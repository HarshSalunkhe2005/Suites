import { PDFCheckBox, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField } from 'pdf-lib';
import { ToolError } from './errors';
import { load } from './pdf';

/** values: { fieldName: text, true/false, or the chosen option }. */
export async function fillForm(bytes, values, lock) {
  const doc = await load(bytes);
  const form = doc.getForm();
  let field;
  try {
    for (field of form.getFields()) {
      const value = values[field.getName()];
      if (value === undefined) continue;
      if (field instanceof PDFTextField) field.setText(value || undefined);
      else if (field instanceof PDFCheckBox) field[value ? 'check' : 'uncheck']();
      else if (field instanceof PDFRadioGroup) {
        // PDF.js gives a button's label when it has one, otherwise its inner name.
        const options = field.getOptions();
        const inner = field.acroField.getOnValues().findIndex((name) => name.decodeText() === value);
        const chosen = options.includes(value) ? value : options[inner];
        if (chosen) field.select(chosen);
      } else if ((field instanceof PDFDropdown || field instanceof PDFOptionList) && value) field.select(value);
    }
    if (lock) form.flatten();
    return { bytes: await doc.save() };
  } catch (error) {
    if (/cannot encode/i.test(String(error?.message))) {
      throw new ToolError('Form boxes only take English and Western European letters. For Hindi or Marathi, type it with Edit a PDF instead.');
    }
    throw error;
  }
}
