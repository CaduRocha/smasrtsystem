-- Excluir usuário do backoffice: o histórico não pode impedir a exclusão do login.
-- Os registros continuam; só o autor fica vazio.
alter table public.speaker_status_history
  drop constraint speaker_status_history_changed_by_fkey,
  add constraint speaker_status_history_changed_by_fkey foreign key (changed_by) references auth.users(id) on delete set null;

alter table public.activity_logs
  drop constraint activity_logs_user_id_fkey,
  add constraint activity_logs_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null;
