/** An error whose message is written for the person using the app. */
export class ToolError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ToolError';
  }
}

export function userMessage(error) {
  if (error?.name === 'ToolError') return error.message;
  return 'That did not work. The file may be damaged, or too big for this device.';
}
