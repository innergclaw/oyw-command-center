// No network transport, accounts or credentials in the public demonstration.
const unavailable = async (..._args: unknown[]): Promise<never> => { throw new Error('Live data is not available in the demo.') }
export const api = { get: unavailable as (...args: unknown[]) => Promise<{data:any}>, post: unavailable as (...args: unknown[]) => Promise<{data:any}> }
export const auth = { signIn: unavailable, signup: unavailable, sendLink: unavailable }
