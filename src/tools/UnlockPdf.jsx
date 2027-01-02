import { useState } from 'react';
import FileList from '../ui/FileList';
import PasswordFields from '../ui/PasswordFields';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { savePdf } from './saving';

export default function UnlockPdf() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [password, setPassword] = useState('');

  const go = () => job.start(() => savePdf(table.items[0].file, 'unlockPdf', { password }, {
    suffix: 'unlocked', title: 'PDF unlocked', detail: 'It opens without a password now.',
  }));

  return (
    <ToolPage
      title="Unlock a PDF"
      intro="Remove a password you know, so you stop typing it every time."
      kind="pdf" single table={table} job={job} onRun={go} action="Unlock PDF"
      note="This does not guess passwords. Leave the box empty if the PDF opens without one but blocks printing or copying."
      preview={<FileList table={table} job={job} />}
    >
      <PasswordFields fields={[['Its password', password, (value) => { job.reset(); setPassword(value); }]]} />
    </ToolPage>
  );
}
