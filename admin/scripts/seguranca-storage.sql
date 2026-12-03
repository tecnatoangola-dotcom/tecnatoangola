-- Correções de segurança do Supabase (TECNATO) — 2026-12-03
-- Correr uma vez no SQL Editor do Supabase (projecto de produção).
--
-- 1) Bucket "candidaturas": qualquer visitante conseguia LISTAR e DESCARREGAR
--    os vídeos/fotos dos candidatos com a chave pública (anon). O site só
--    precisa de ENVIAR ficheiros; quem os vê é o admin (service key, que
--    ignora as políticas). Passa a haver só INSERT.
-- 2) Bucket "perfis": cada utilizador só lê/escreve a sua própria pasta
--    (<user_id>/avatar.jpg). Visitantes anónimos deixam de ter acesso.
-- 3) A chave NVIDIA estava guardada em site_conteudo (leitura pública).
--    É removida; o chat usa NVIDIA_API_KEY nas variáveis da Vercel.

begin;

-- Remove as políticas actuais que tocam nestes dois buckets.
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
     where schemaname = 'storage' and tablename = 'objects'
       and (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '''(candidaturas|perfis)'''
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- Garante que os buckets não são públicos.
update storage.buckets set public = false where id in ('candidaturas', 'perfis');

-- candidaturas: só envio (anónimo ou com sessão), nunca leitura/listagem.
create policy "candidaturas_enviar"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'candidaturas');

-- perfis: cada utilizador só mexe na sua própria pasta.
create policy "perfis_ler_proprio"
  on storage.objects for select to authenticated
  using (bucket_id = 'perfis' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "perfis_enviar_proprio"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'perfis' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "perfis_actualizar_proprio"
  on storage.objects for update to authenticated
  using (bucket_id = 'perfis' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'perfis' and (storage.foldername(name))[1] = auth.uid()::text);

-- Retira a chave da IA do conteúdo público do site.
update public.site_conteudo
   set valor = valor - 'apiKey'
 where chave = 'aiSupport' and valor ? 'apiKey';

commit;
