/** Attack: tests/sftp.test.js */
/** Waits for `promise`, but fails with `message` once the time is over. */
export async function within(milliseconds, promise, message) {
  let timer;
  const expired = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), milliseconds);
  });
  try {
    return await Promise.race([promise, expired]);
  } finally {
    clearTimeout(timer);
  }
}
