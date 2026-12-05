import nodemailer from "nodemailer";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type NotificationRow = {
  notification_id: string;
  recipient_email: string;
  notification_type: string;
  payload: Record<string, unknown>;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function getString(payload: Record<string, unknown>, key: string): string {
  const value = payload[key];
  return typeof value === "string" ? value : "";
}

function getSiteUrl(): string {
  const configured = process.env.APP_BASE_URL || "https://wagmiclub.co.uk";
  const url = new URL(configured);
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error("APP_BASE_URL must use HTTPS.");
  }
  return url.origin;
}

function notificationContent(type: string, payload: Record<string, unknown>) {
  const title = getString(payload, "programme_title") || "your WAGMI programme";
  const slug = encodeURIComponent(getString(payload, "programme_slug"));
  const programmeUrl = `${getSiteUrl()}/programmes/${slug}`;
  const status = getString(payload, "status").replaceAll("_", " ");
  const feedback = getString(payload, "feedback");

  if (type === "programme_invitation") {
    if (getString(payload, "status") === "revoked") {
      return {
        subject: `Programme invitation update — ${title}`,
        heading: `Your invitation to ${title} has been withdrawn`,
        message: "A WAGMI administrator has withdrawn this invitation. Contact the WAGMI team if you have questions.",
        link: `${programmeUrl}`,
        linkLabel: "View programme",
      };
    }
    return {
      subject: `You’re invited to apply — ${title}`,
      heading: `An invitation for ${title}`,
      message: "You’ve been invited to apply for this WAGMI programme. Sign in to read the details and submit your application.",
      link: `${programmeUrl}/apply`,
      linkLabel: "View invitation",
    };
  }
  if (type === "application_submitted") {
    return {
      subject: `Application received — ${title}`,
      heading: "We’ve received your application",
      message: `Your application for ${title} has been submitted. We’ll update you when its status changes.`,
      link: `${getSiteUrl()}/dashboard`,
      linkLabel: "View your dashboard",
    };
  }
  if (type === "programme_access") {
    const granted = status === "active";
    return {
      subject: `${granted ? "Programme access granted" : "Programme access updated"} — ${title}`,
      heading: granted ? `You’re part of ${title}` : `Your access to ${title} has changed`,
      message: granted
        ? `A WAGMI administrator has granted you access to ${title}.`
        : `A WAGMI administrator has removed your access to ${title}.`,
      link: `${programmeUrl}`,
      linkLabel: "View programme",
    };
  }

  return {
    subject: `Application update — ${title}`,
    heading: `Your application is ${status || "updated"}`,
    message: feedback || `There’s an update to your application for ${title}. Sign in to see the latest details.`,
    link: `${getSiteUrl()}/dashboard`,
    linkLabel: "View your dashboard",
  };
}

export async function dispatchProgrammeNotification(notificationId: string): Promise<"sent" | "failed" | "not_claimed"> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_programme_notification", {
    p_notification_id: notificationId,
  });
  if (error) throw new Error(`Could not claim the membership notification: ${error.message}`);
  const notification = (data?.[0] ?? null) as NotificationRow | null;
  if (!notification) return "not_claimed";

  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT || "587");
  const smtpUser = process.env.SMTP_USER;
  const smtpPassword = process.env.SMTP_PASSWORD;
  const smtpFrom = process.env.SMTP_FROM;
  if (!smtpHost || !smtpUser || !smtpPassword || !smtpFrom || !Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    const { error: completionError } = await supabase.rpc("complete_programme_notification", {
      p_notification_id: notificationId,
      p_sent: false,
      p_error_code: "smtp_not_configured",
    });
    if (completionError) throw new Error(`Could not record missing SMTP configuration: ${completionError.message}`);
    return "failed";
  }

  let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
  try {
    const content = notificationContent(notification.notification_type, notification.payload);
    const safeHeading = escapeHtml(content.heading);
    const safeMessage = escapeHtml(content.message);
    const safeLink = escapeHtml(content.link);
    const safeLinkLabel = escapeHtml(content.linkLabel);
    transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPassword },
      tls: { minVersion: "TLSv1.2" },
    });
    await transporter.sendMail({
      from: smtpFrom,
      to: notification.recipient_email,
      subject: content.subject.replace(/[\r\n]/g, " ").slice(0, 200),
      text: `${content.heading}\n\n${content.message}\n\n${content.link}`,
      html: `<div style="background:#f7f6f3;padding:32px 16px;color:#171717;font-family:Arial,sans-serif"><div style="margin:0 auto;max-width:560px;background:#fff;padding:36px"><p style="color:#8b7b63;font-size:12px;font-weight:bold;letter-spacing:2px">WAGMI CLUB</p><h1 style="font-size:26px;line-height:1.2">${safeHeading}</h1><p style="font-size:16px;line-height:1.6">${safeMessage}</p><p style="margin-top:28px"><a href="${safeLink}" style="background:#e8dfd1;color:#171717;padding:14px 20px;text-decoration:none;font-weight:bold">${safeLinkLabel}</a></p></div></div>`,
    });
  } catch (error) {
    const { error: completionError } = await supabase.rpc("complete_programme_notification", {
      p_notification_id: notificationId,
      p_sent: false,
      p_error_code: "smtp_delivery_failed",
    });
    if (completionError) throw new Error(`SMTP delivery failed and its status could not be recorded: ${completionError.message}`);
    console.error("Programme notification delivery failed", error instanceof Error ? error.name : "unknown_error");
    return "failed";
  } finally {
    transporter?.close();
  }

  const { error: completionError } = await supabase.rpc("complete_programme_notification", {
    p_notification_id: notificationId,
    p_sent: true,
  });
  if (completionError) throw new Error(`Email was sent but its delivery status could not be recorded: ${completionError.message}`);
  return "sent";
}
