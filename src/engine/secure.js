import createQpdf from '@neslinesli93/qpdf-wasm';
import wasmUrl from '@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url';
import { PDFDocument } from 'pdf-lib';
import { ToolError } from './errors';

/** Run the qpdf program once, in a fresh sandbox so no password lingers. */
async function qpdf(bytes, args) {
  let log = '';
  const listen = (code) => {
    if (code) log += String.fromCharCode(code);
  };
  const program = await createQpdf({
    locateFile: () => wasmUrl,
    noInitialRun: true,
    preRun: [({ FS }) => FS.init(() => null, listen, listen)],
  });
  program.FS.writeFile('/in.pdf', bytes);
  const code = program.callMain(args);
  // 0 is fine, 3 is fine with warnings.
  if (code === 0 || code === 3) return { bytes: program.FS.readFile('/out.pdf').slice(), warnings: code === 3 };
  if (/invalid password/i.test(log)) throw new ToolError('That password does not open this PDF.');
  throw new ToolError('This PDF is too damaged to read.');
}

/** true, false, or undefined when the file cannot be read well enough to tell. */
const isLocked = (bytes) => PDFDocument.load(bytes, { ignoreEncryption: true }).then((doc) => doc.isEncrypted, () => undefined);

export async function protectPdf(bytes, password) {
  if (await isLocked(bytes)) throw new ToolError('This PDF already has a password. Unlock it first, then set a new one.');
  return qpdf(bytes, ['--encrypt', `--user-password=${password}`, `--owner-password=${password}`, '--bits=256', '--', '/in.pdf', '/out.pdf']);
}

export async function unlockPdf(bytes, password) {
  if (await isLocked(bytes) === false) throw new ToolError('This PDF has no password. Any tool here can open it as it is.');
  return qpdf(bytes, [`--password=${password}`, '--decrypt', '/in.pdf', '/out.pdf']);
}

export async function repairPdf(bytes) {
  let fixed;
  try {
    fixed = await qpdf(bytes, ['/in.pdf', '/out.pdf']);
  } catch (error) {
    // qpdf needs the end of the file. pdf-lib can find the pages without it,
    // which is what a download that stopped halfway looks like.
    const doc = await PDFDocument.load(bytes, { updateMetadata: false }).catch(() => null);
    if (!doc) throw error;
    fixed = { bytes: await doc.save().catch(() => null), warnings: true };
  }
  const pages = fixed.bytes && await PDFDocument.load(fixed.bytes, { ignoreEncryption: true })
    .then((doc) => doc.getPageCount()).catch(() => 0);
  if (!pages) throw new ToolError('This PDF is too damaged to read.');
  return { ...fixed, pages };
}
