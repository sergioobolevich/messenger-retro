ALTER TABLE xmpp_sessions ADD COLUMN channel_hash TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE INDEX xmpp_channel ON xmpp_sessions(channel_hash) WHERE presence IS NOT NULL;
