// SPDX-License-Identifier: MPL-2.0
// Local-only conversion for the AAC recording made by the portal's microphone.
// The AVC image below is a synthetic, fixed frame, not a camera capture.
import {
  BlobSource, BufferTarget, EncodedAudioPacketSource, EncodedPacket, EncodedPacketSink,
  EncodedVideoPacketSource, Input, MP4, Mp4OutputFormat, Output,
} from './mediabunny-1.66.8.mjs';
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const frame = bytes('AAAAzGWIhAV8RigADXnHAAEAaOAAI0MnJycnJycnJycnJycnJycnJycnXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXgA==');
const videoCfg = {
  codec:'avc1.42c00b',codedWidth:320,codedHeight:180,
  description:bytes('AULAC//hABlnQsAL2QFBn58BEAAAAwAQAAADACDxQqSAAQAFaMuDyyA='),
};
export async function forAlbum(blob, valid = () => true){
  if (!(blob instanceof Blob) || !blob.size || blob.size > 64 * 1024 * 1024) throw new Error('size');
  const input = new Input({formats:[MP4],source:new BlobSource(blob)});
  let out;
  try {
    if (!(await input.canRead()) || await input.getPrimaryVideoTrack()) throw new Error('audio only');
    const audio = await input.getPrimaryAudioTrack();
    if (!audio || await audio.getCodec() !== 'aac') throw new Error('AAC required');
    const decoderConfig = await audio.getDecoderConfig(), sink = new EncodedPacketSink(audio);
    const first = await sink.getFirstPacket(), end = await audio.computeDuration();
    if (!decoderConfig || !first || !(end > 0 && end <= 3610) || !valid()) throw new Error('duration');
    const target = new BufferTarget();
    out = new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target});
    const v = new EncodedVideoPacketSource('avc'), a = new EncodedAudioPacketSource('aac');
    out.addVideoTrack(v);out.addAudioTrack(a);
    await out.start();
    let t=0, f=0, n=0;
    for await (const packet of sink.packets(first)) {
      if ((n % 512)===0 && !valid()) throw new Error('cancelled');
      // Each static frame is a keyframe. Interleaving keeps long recordings bounded.
      while (t < end && t <= Math.max(0,packet.timestamp)) {
        await v.add(new EncodedPacket(frame,'key',t,Math.min(1,end-t),f),f++ ? undefined : {decoderConfig:videoCfg});
        t++;
      }
      await a.add(packet,n++ ? undefined : {decoderConfig});
    }
    while(t<end) {
      await v.add(new EncodedPacket(frame,'key',t,Math.min(1,end-t),f),f++ ? undefined : {decoderConfig:videoCfg});t++;
    }
    a.close();v.close();
    if (!n || !valid()) throw new Error('cancelled');
    await out.finalize();
    return new Blob([target.buffer],{type:'video/mp4'});
  } catch(e) {
    if (out?.state==='started') await out.cancel().catch(()=>{});
    throw e;
  } finally { input.dispose(); }
}
