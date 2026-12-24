import {captureGeometry} from './gallery.js';
self.onmessage=({data:{id,density,outfit}})=>{
  try {
    const {parts,buffers}=captureGeometry(id,density,outfit);
    self.postMessage({id,parts},buffers);
  } catch {
    self.postMessage({id,error:true});
  }
};
