const opening = new Promise((resolve, reject) => {
  const request = indexedDB.open('haru-end', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('records', {keyPath:'id'});
  request.onsuccess = () => {
    request.result.onversionchange = () => request.result.close();
    resolve(request.result);
  };
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('다른 탭을 닫고 다시 열어 주세요.'));
});
async function operation(mode, run) {
  const db = await opening;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('records', mode);
    const result = run(tx.objectStore('records'));
    tx.oncomplete = () => resolve(result?.result);
    tx.onabort = () => reject(tx.error ?? new Error('저장 작업이 중단됐어요.'));
    tx.onerror = () => reject(tx.error);
  });
}
export const all = () => operation('readonly', store => store.getAll());
export const put = record => operation('readwrite', store => store.put(record));
export const remove = id => operation('readwrite', store => store.delete(id));
export const replace = records => operation('readwrite', store => {
  store.clear();
  records.forEach(record => store.put(record));
});
