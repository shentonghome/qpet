// First launch only. No dedicated probe context, persistent GPU string or
// network request. Chromium may coarsen or omit any of the hardware hints.
export function preferredQuality({gpu='',threads=0,memory=0,mobile=false,webgl2=true}={}){
  const name=String(gpu).slice(0,300).replace(/\(TM\)|\(R\)/gi,'').replace(/\s+/g,' ');
  const software=/swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver|microsoft warp/i.test(name);
  const small=memory>0&&memory<=3||threads>0&&threads<=4;
  const slow=/adreno\s*[345]\d\d|mali[- ](?:t\d+|g(?:31|51|52|57))\b|intel.*(?:hd graphics [234]\d\d\d|uhd graphics 60[05])/i.test(name);
  // Mobile CPU count alone cannot distinguish a flagship from a budget SoC.
  const fast=mobile
    ? /adreno\s*(?:7[45]\d|[89]\d\d|8 elite)|immortalis[- ]g[79]\d\d|mali[- ]g(?:72[05]|9\d\d)|xclipse\s*9[45]\d/i.test(name)
    : /geforce\s+rtx\s*[2-6]\d{3}|geforce\s+gtx\s*1(?:0[78]|66)0|radeon(?:\s+pro)?\s+rx\s+[56789][5-9]\d\d|apple\s+m[1-9]\b|arc[ (]+[ab][57]\d\d/i.test(name);
  const budget=software||!webgl2||small||slow;
  const high=!budget&&fast&&threads>=6&&(!memory||memory>=6);
  const tier=software||!webgl2?'battery':budget?'auto':high?'ultra':'fine';
  return {quality:tier,worldQuality:tier,floatingQuality:budget?'auto':'fine',qualityPending:false};
}
export function firstQuality(renderer,mobile,nav=navigator){
  let gpu='';
  try{
    const gl=renderer.getContext();
    const id=gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL;
    gpu=gl.getParameter(id||gl.RENDERER);
  }catch{ /* Privacy-restricted WebViews can decline the renderer query. */ }
  return preferredQuality({gpu,mobile,threads:nav.hardwareConcurrency,memory:nav.deviceMemory,
    webgl2:renderer.capabilities.isWebGL2});
}
