// Preserve the login graphic and its foreground opacity in the Finder icon.
const fs=require('node:fs'), {execFileSync}=require('node:child_process')
function block(type,payload){
  const h=Buffer.alloc(8)
  h.write(type);h.writeUInt32BE(payload.length+8,4)
  return Buffer.concat([h,payload])
}
const variants=['icp4','icp5','icp6','ic07','ic08','ic09','ic10'].map((name,i)=>{
  const n=16<<i, w=Math.round(0.92*n)
  return block(name,execFileSync('magick',['app/ui/assets/extra/msn-people.png','-channel','A','-evaluate','multiply','9.81','+channel','-resize',w+'x'+w,'-background','none','-gravity','center','-extent',n+'x'+n,'-strip','png32:-'],{maxBuffer:4e6}))
})
fs.writeFileSync('app/AppIcon.icns',block('icns',Buffer.concat(variants)))
