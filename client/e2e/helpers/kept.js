// From the next page load on, this device has never seen the account: the copy belongs to nobody, so the app shows none of it
export const forgetKept = (page) => page.evaluate(() => localStorage.removeItem('ledgerling.cacheOwner'));

// What the app keeps on this device to open with the last numbers (src/data/storage.js): the first part of the name of every
// answer, like "wallets" or "summary"
export const keptAnswers = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const opening = window.indexedDB.open('ledgerling');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const reading = opening.result.transaction('answers').objectStore('answers').getAll();
          reading.onerror = () => reject(reading.error);
          reading.onsuccess = () => {
            opening.result.close();
            resolve([...new Set(reading.result.map(({ key }) => key[0]))].sort());
          };
        };
      })
  );
