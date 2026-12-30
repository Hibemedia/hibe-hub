CREATE OR REPLACE FUNCTION public.users_protect_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE me uuid := (select auth.uid());
BEGIN
  -- Server-side code (no signed-in user) is left alone; a signed-in person changes only their own name, job title and photo.
  IF me IS NULL THEN RETURN NEW; END IF;
  IF NEW.first_name IS DISTINCT FROM OLD.first_name OR NEW.last_name IS DISTINCT FROM OLD.last_name
     OR NEW.full_name IS DISTINCT FROM OLD.full_name OR NEW.job_title IS DISTINCT FROM OLD.job_title
     OR NEW.avatar_url IS DISTINCT FROM OLD.avatar_url THEN
    IF OLD.id IS DISTINCT FROM me THEN
      RAISE EXCEPTION 'Je kunt alleen je eigen profiel wijzigen' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.avatar_url IS DISTINCT FROM OLD.avatar_url AND NEW.avatar_url IS NOT NULL
     AND left(NEW.avatar_url, length('storage:avatars/' || me::text || '/')) <> 'storage:avatars/' || me::text || '/' THEN
    RAISE EXCEPTION 'Een profielfoto moet in je eigen map staan' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS users_protect_profile ON public.users;
CREATE TRIGGER users_protect_profile BEFORE UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.users_protect_profile();