DROP POLICY "Demo copilot transcript is readable" ON public.copilot_messages;
DROP POLICY "Demo copilot transcript is writable" ON public.copilot_messages;
DROP POLICY "Demo copilot transcript is clearable" ON public.copilot_messages;

REVOKE ALL ON public.copilot_messages FROM anon;
REVOKE ALL ON public.copilot_messages FROM authenticated;
GRANT ALL ON public.copilot_messages TO service_role;