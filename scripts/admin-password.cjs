'use strict';
// Maintainer-only tool. No plaintext in process arguments, stdout, the
// repository or a build. Official installations contain just the verifier.
const path=require('node:path');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {matches}=require('../main/admin');
if(process.platform!=='win32')throw Error('Use the Windows account that created this verifier.');
const privateFile=path.join(process.env.LOCALAPPDATA,'QPet','signing','qpet-admin.dpapi');
const publicFile=path.join(__dirname,'..','assets','admin-verifier.json');
function protect(input,operation) {
  const command=[
    "$ErrorActionPreference='Stop'",
    'Add-Type -AssemblyName System.Security',
    '$s=[IO.MemoryStream]::new()',
    '[Console]::OpenStandardInput().CopyTo($s)',
    '$out=[Security.Cryptography.ProtectedData]::'+operation+'($s.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)',
    '[Console]::OpenStandardOutput().Write($out,0,$out.Length)'
  ].join('; ');
  return execFileSync(shell(),['-NoProfile','-NonInteractive','-Command',command],{input,windowsHide:true});
}
function shell() {
  return path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
}
function init() {
  if(fs.existsSync(publicFile)||fs.existsSync(privateFile))throw Error('Existing admin credential. No files changed.');
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pass=Buffer.from(Array.from(crypto.randomBytes(24),n=>alphabet[n&31]).join(''),'ascii');
  const salt=crypto.randomBytes(16);
  const iterations=600000;
  const digest=crypto.pbkdf2Sync(pass,salt,iterations,32,'sha256');
  const sealed=protect(pass,'Protect');
  pass.fill(0);
  fs.mkdirSync(path.dirname(privateFile),{recursive:true});
  fs.writeFileSync(privateFile,sealed,{flag:'wx',mode:0o600});
  fs.writeFileSync(publicFile,JSON.stringify({salt:salt.toString('base64'),iterations,digest:digest.toString('base64')},null,2)+'\n',{flag:'wx'});
}
async function main() {
  const op=process.argv[2]||'show';
  if(op==='init')init();
  if(!['init','check','show'].includes(op))throw Error('Expected show or check');
  if(!fs.existsSync(privateFile))throw Error('This account does not have the maintainer credential.');
  const pass=protect(fs.readFileSync(privateFile),'Unprotect');
  try {
    if(!await matches(pass.toString('ascii'),require(publicFile)))throw Error('Different credential for this build.');
    if(op!=='show')return console.log('Administrator verifier and protected local credential match.');
    // Read through stdin, never through an argument or a transcript.
    const code=[
      "$ErrorActionPreference='Stop'",
      'Add-Type -AssemblyName System.Windows.Forms',
      '[Windows.Forms.Application]::EnableVisualStyles()',
      '$box=New-Object Windows.Forms.Form',
      '$box.Text="QPet   ·   管理员测试档"',
      '$box.StartPosition="CenterScreen"',
      '$box.FormBorderStyle="FixedDialog"',
      '$box.MaximizeBox=$false',
      '$box.ClientSize=New-Object Drawing.Size(424,116)',
      '$field=New-Object Windows.Forms.TextBox',
      '$field.ReadOnly=$true',
      '$field.Font=New-Object Drawing.Font("Consolas",15)',
      '$field.SetBounds(18,18,388,35)',
      '$field.UseSystemPasswordChar=$true',
      '$field.Text=[Console]::In.ReadToEnd()',
      '$reveal=New-Object Windows.Forms.CheckBox',
      '$reveal.Text="显示密码"',
      '$reveal.SetBounds(18,63,100,36)',
      '$reveal.Add_CheckedChanged({$field.UseSystemPasswordChar=-not $reveal.Checked})',
      '$close=New-Object Windows.Forms.Button',
      '$close.Text="关闭"',
      '$close.SetBounds(302,63,104,36)',
      '$close.Add_Click({$box.Close()})',
      '$box.CancelButton=$close',
      '$box.Controls.AddRange(@($field,$reveal,$close))',
      '[void]$box.ShowDialog()',
      '$field.Clear()',
      '$box.Dispose()'
    ].join('; ');
    const formatted=Buffer.from(pass.toString('ascii').match(/.{4}/g).join('-'),'ascii');
    try {execFileSync(shell(),['-NoProfile','-STA','-NonInteractive','-Command',code],{input:formatted,windowsHide:true});}
    finally {formatted.fill(0);}
  } finally {pass.fill(0);}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
