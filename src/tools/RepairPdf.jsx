import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';
import { savePdf } from './saving';

export default function RepairPdf() {
  const table = useTable('pdf', true);
  const job = useJob();
  const go = () => job.start(() => savePdf(table.items[0].file, 'repairPdf', {}, {
    suffix: 'repaired',
    title: ({ warnings }) => (warnings ? 'PDF repaired' : 'No damage found'),
    detail: ({ pages }) => `${plural(pages, 'page')} in the new file. Check that nothing is missing.`,
  }));
  return (
    <ToolPage
      title="Repair a PDF"
      intro="For a PDF that will not open. It rebuilds the file's index and saves what can be read."
      kind="pdf" single table={table} job={job} onRun={go} action="Repair PDF"
      note="Parts that are missing from the file, such as a download that stopped halfway, cannot be brought back."
      preview={<FileList table={table} job={job} />}
    />
  );
}
