// U²-Net-P inference runs off the UI thread. Weights and runtime stay on device.
importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./', location.href).href;
let session;
onmessage = async ({data})=>{
  try {
    session ||= await ort.InferenceSession.create('u2netp.onnx',{executionProviders:['wasm']});
    const count = 320*320, x=new Float32Array(count*3);
    for(let i=0;i<count;i++) {
      x[i]=(data[4*i]/255-.485)/.229;
      x[count+i]=(data[4*i+1]/255-.456)/.224;
      x[count*2+i]=(data[4*i+2]/255-.406)/.225;
    }
    const outputs=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',x,[1,3,320,320])});
    const mask=outputs[session.outputNames[0]].data;
    postMessage(mask.slice());
    Object.values(outputs).forEach(t=>t.dispose());
  } catch(err) {postMessage({error:String(err)});}
};
