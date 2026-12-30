'use strict';
importScripts('pattern_filter.js');
self.onmessage=function(e){
  try {
    const {filter,prev,maxAttempts}=e.data;
    self.postMessage(self.LottoPattern.drawFiltered(filter,prev,maxAttempts));
  }catch(error){self.postMessage({error:String(error&&error.message||error)});}
};
