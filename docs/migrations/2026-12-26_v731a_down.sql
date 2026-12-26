-- تراجع v731a: تزول الاستعادة من الواجهة، ويبقى ما استُعيد
drop policy if exists "owner restores audio" on storage.objects;
drop function if exists public.rec_audio_gone(), public.rec_audio_back(text), public.rec_audio_back_ok(text);
