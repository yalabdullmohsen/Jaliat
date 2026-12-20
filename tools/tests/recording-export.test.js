const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const file = fs.readFileSync("tools/e2e/synthetic-voice.m4a");
const album = () => import("../../brand/recording-export/album.mjs");
test("فيديو الألبوم يحتوي نفس حزم صوت الميكروفون وصورة ثابتة فقط", async()=>{
  const {forAlbum}=await album();
  const {Input,BlobSource,EncodedPacketSink,MP4}=await import("../../brand/recording-export/mediabunny-1.66.8.mjs");
  const src=new Blob([file],{type:"audio/mp4"});const video=await forAlbum(src);
  assert.equal(video.type,"video/mp4");
  const packets = async input => {
    const track=await input.getPrimaryAudioTrack(), sink=new EncodedPacketSink(track), packets=[];
    for await(const p of sink.packets()) packets.push(Buffer.from(p.data));
    return packets;
  };
  const a=new Input({formats:[MP4],source:new BlobSource(src)}),b=new Input({formats:[MP4],source:new BlobSource(video)});
  try {
    const v=await b.getPrimaryVideoTrack(); assert.equal(await v.getCodec(),"avc");
    assert.deepEqual(await packets(a),await packets(b));
    const ta=await a.computeDuration(), tv=await v.computeDuration();
    assert.ok(Math.abs(ta-tv)<0.01);
  } finally { a.dispose();b.dispose(); }
});
test("لا فيديو لتسجيل فارغ أو محتوى غير مدعوم أو جلسة غادرت",async()=>{
  const {forAlbum}=await album();
  await assert.rejects(forAlbum(new Blob()));
  await assert.rejects(forAlbum(new Blob(["unsupported"],{type:"audio/webm"})));
  await assert.rejects(forAlbum(new Blob([file],{type:"audio/mp4"}),()=>false));
});
