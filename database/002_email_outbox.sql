CREATE TABLE email_outbox (
 notification_id uuid PRIMARY KEY REFERENCES notifications ON DELETE CASCADE,
 sent_at timestamptz,
 attempts integer NOT NULL DEFAULT 0,
 available_at timestamptz NOT NULL DEFAULT now(),
 last_error text
);
CREATE INDEX email_pending ON email_outbox(available_at) WHERE sent_at IS NULL;
CREATE FUNCTION queue_notification_email() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO email_outbox(notification_id) VALUES(NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER notification_email AFTER INSERT ON notifications
FOR EACH ROW EXECUTE FUNCTION queue_notification_email();
