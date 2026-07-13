/**
 * Helper to compile message templates with variable substitution.
 * Replaces `{{variable_name}}` with values from the variables object.
 */
export function compileTemplate(template: string, variables: Record<string, string | number>): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
    const value = variables[key];
    return value !== undefined ? String(value) : `{{${key}}}`;
  });
}

/**
 * Standard notification template dictionary
 */
export const NOTIFICATION_TEMPLATES = {
  // --- Lead Assignment ---
  lead_assigned_sms: 
    "Hi {{rep_name}}, you have been assigned a new lead: {{client_name}} for {{vehicle_details}} ({{film_type}}). Check your dashboard.",
  lead_assigned_email_subject: 
    "New Lead Assigned: {{client_name}}",
  lead_assigned_email_body: 
    "Hello {{rep_name}},\n\nYou have been assigned a new lead in the Film Bros Command Center.\n\nLead Details:\n- Name: {{client_name}}\n- Phone: {{client_phone}}\n- Email: {{client_email}}\n- Vehicle: {{vehicle_details}}\n- Service: {{film_type}}\n- Source: {{source}}\n\nPlease contact the lead as soon as possible.",
  
  // --- Lead Hot Notification ---
  lead_scored_hot_sms:
    "URGENT: Lead {{client_name}} scored HOT ({{score}}). Urgency: {{urgency}}. Recommended action: {{recommended_action}}.",
  lead_scored_hot_in_app:
    "Lead {{client_name}} scored {{score}}/100 (Hot) for {{film_type}} tinting.",

  // --- Appointment Created ---
  appointment_created_sms:
    "Hi {{client_name}}, your consultation for {{service_type}} at Film Bros is confirmed for {{appointment_time}}.",
  appointment_created_email_subject:
    "Consultation Confirmed - Film Bros",
  appointment_created_email_body:
    "Hello {{client_name}},\n\nYour consultation at Film Bros has been booked.\n\nDetails:\n- Service: {{service_type}}\n- Time: {{appointment_time}}\n- Location: {{location}}\n\nIf you need to reschedule or cancel, please contact us or reply to this email.",

  // --- Appointment Rescheduled ---
  appointment_rescheduled_sms:
    "Hi {{client_name}}, your {{service_type}} consultation has been rescheduled to {{appointment_time}}.",
  appointment_rescheduled_email_subject:
    "Consultation Rescheduled - Film Bros",
  appointment_rescheduled_email_body:
    "Hello {{client_name}},\n\nYour consultation at Film Bros has been rescheduled.\n\nNew Details:\n- Service: {{service_type}}\n- Time: {{appointment_time}}\n- Location: {{location}}\n\nIf you have any questions, please contact us.",

  // --- Appointment Cancelled ---
  appointment_cancelled_sms:
    "Hi {{client_name}}, your consultation for {{service_type}} on {{appointment_time}} has been cancelled.",
  appointment_cancelled_email_subject:
    "Consultation Cancelled - Film Bros",
  appointment_cancelled_email_body:
    "Hello {{client_name}},\n\nThis email confirms that your Film Bros consultation for {{service_type}} scheduled for {{appointment_time}} has been cancelled.\n\nIf you wish to re-book, please contact us.",

  // --- Appointment Reminders ---
  appointment_remind_24h_sms:
    "Hi {{client_name}}, this is a reminder from Film Bros that your {{service_type}} consultation is scheduled for tomorrow at {{appointment_time}}.",
  appointment_remind_24h_email_subject:
    "Reminder: Consultation Tomorrow - Film Bros",
  appointment_remind_24h_email_body:
    "Hello {{client_name}},\n\nThis is a reminder that your consultation at Film Bros is scheduled for tomorrow.\n\nDetails:\n- Service: {{service_type}}\n- Time: {{appointment_time}}\n- Location: {{location}}\n\nWe look forward to seeing you!",

  appointment_remind_1h_sms:
    "Hi {{client_name}}, we'll see you in 1 hour (at {{appointment_time}}) for your Film Bros consultation.",

  // --- TintWiz Job Completed (Review Request) ---
  review_request_sms:
    "Hi {{client_name}}, thanks for choosing Film Bros for your {{service_type}} tint! We hope you love the result. Please share your experience by leaving us a review: {{review_link}}",
  review_request_email_subject:
    "How was your experience with Film Bros?",
  review_request_email_body:
    "Hello {{client_name}},\n\nThank you for trusting Film Bros with your {{service_type}} project!\n\nWe hope the service met your expectations. If you have a minute, we would appreciate it if you could leave us a review:\n{{review_link}}\n\nIf you have any feedback or concerns, please don't hesitate to reply directly to this email.\n\nBest regards,\nThe Film Bros Team",
};

export type TemplateKey = keyof typeof NOTIFICATION_TEMPLATES;
