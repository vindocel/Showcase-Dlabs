/* Which connected devices transfer through the preview network, for the Controller's lenses. */
(() => {
  const section=document.querySelector('#controller-lights-section');
  if(!section)return;
  const inspector=section.closest('.inspector');
  const t=key=>window.DFM_I18N.t(key),devices=document.querySelector('#controller-devices'),battery=document.querySelector('#controller-battery'),fast=document.querySelector('#controller-fast'),fastStatus=document.querySelector('#controller-fast-status');
  const activity={emitter:true,receiver:true,tesla:true,battery:'charging',fast:false};
  function apply(){
    for(const button of devices.children)button.setAttribute('aria-pressed',String(activity[button.dataset.device]));
    for(const button of battery.children)button.setAttribute('aria-pressed',String(activity.battery===button.dataset.battery));
    fast.setAttribute('aria-checked',String(activity.fast));fastStatus.textContent=t(activity.fast?'flux.lights.on':'flux.lights.off');
    window.DFM_APP.viewer?.setControllerActivity({...activity});
  }
  function button(parent,label,data,onClick){const b=document.createElement('button');b.type='button';b.textContent=t(label);Object.assign(b.dataset,data);b.addEventListener('click',()=>{onClick();apply();});parent.append(b);}
  for(const device of ['emitter','receiver','tesla'])button(devices,'flux.lights.'+device,{device},()=>{activity[device]=!activity[device];});
  for(const [value,label] of [['none','flux.lights.battery_none'],['charging','flux.state.charging'],['discharging','flux.state.discharging']])button(battery,label,{battery:value},()=>{activity.battery=value;});
  fast.addEventListener('click',()=>{activity.fast=!activity.fast;apply();});
  window.DF_FLUX_CONTROLLER={sync(asset,state){
    const isController=asset.flux?.type==='controller';
    inspector.toggleAttribute('data-controller',isController);
    section.hidden=!(isController&&state==='active');
    apply();
  }};
})();
