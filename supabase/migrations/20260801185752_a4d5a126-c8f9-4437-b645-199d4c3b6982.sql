CREATE TABLE public.copilot_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX copilot_messages_session_idx ON public.copilot_messages (session_id, created_at);

GRANT SELECT, INSERT, DELETE ON public.copilot_messages TO anon;
GRANT SELECT, INSERT, DELETE ON public.copilot_messages TO authenticated;
GRANT ALL ON public.copilot_messages TO service_role;

ALTER TABLE public.copilot_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Demo copilot transcript is readable"
  ON public.copilot_messages FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Demo copilot transcript is writable"
  ON public.copilot_messages FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Demo copilot transcript is clearable"
  ON public.copilot_messages FOR DELETE TO anon, authenticated USING (true);