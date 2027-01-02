import { useState } from 'react';
import FileList from '../ui/FileList';
import PasswordFields from '../ui/PasswordFields';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { savePdf } from './saving';

export default function ProtectPdf() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const change = (setter) => (value) => {
    job.reset();
    setter(value);
  };
  let blocked = '';
  if (!password) blocked = 'Choose a password.';
  // The PDF standard reads only this much of a password.
  else if (new TextEncoder().encode(password).length > 127) blocked = 'That password is too long.';
  else if (password !== again) blocked = 'Type the same password twice.';

  const go = () => job.start(() => savePdf(table.items[0].file, 'protectPdf', { password }, {
    suffix: 'locked', title: 'PDF locked', detail: 'It now asks for your password in every PDF reader.', final: true,
  }));

  return (
    <ToolPage
      title="Protect a PDF"
      intro="Lock it with a password, using AES-256 encryption. The password never leaves this tab."
      kind="pdf" single table={table} job={job} onRun={go} action="Lock PDF" blocked={blocked}
      note="Keep the password safe. Nobody can recover it, including us."
      preview={<FileList table={table} job={job} />}
    >
      <PasswordFields fresh fields={[['Password', password, change(setPassword)], ['Password again', again, change(setAgain)]]} />
    </ToolPage>
  );
}
