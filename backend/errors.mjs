export class ApiError extends Error {
  constructor(status, code, message = code.replaceAll('_', ' ').toLowerCase()) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function requireValue(value, status, code) {
  if (!value) throw new ApiError(status, code);
  return value;
}
