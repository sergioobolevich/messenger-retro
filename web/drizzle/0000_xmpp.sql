CREATE TABLE xmpp_sessions (
  sid_hash TEXT PRIMARY KEY NOT NULL,
  jid TEXT NOT NULL UNIQUE,
  rid INTEGER NOT NULL,
  stage TEXT NOT NULL,
  step TEXT NOT NULL,
  presence TEXT,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE xmpp_messages (
  seq INTEGER PRIMARY KEY,
  sender TEXT NOT NULL,
  mid TEXT NOT NULL,
  recipient TEXT,
  payload TEXT,
  created INTEGER NOT NULL,
  UNIQUE(sender, mid)
);
--> statement-breakpoint
CREATE INDEX xmpp_inbox ON xmpp_messages(recipient, seq);
--> statement-breakpoint
CREATE INDEX xmpp_lifetime ON xmpp_messages(created);
--> statement-breakpoint
CREATE INDEX xmpp_rate ON xmpp_messages(sender, created);
