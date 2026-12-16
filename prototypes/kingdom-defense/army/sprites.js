// Shared raider walk frames sit in the saddle. Only the mount needs new pixels.
const ArmySprites=(()=>{
  const palette={k:'#37241f',b:'#815036',c:'#ae6441',h:'#e49f5a',s:'#f3da95',r:'#af3e24',w:'#fff3c9'};
  const body=[
    '   k kkk             ',
    '   kbkkbk            ',
    '  khchckkk           ',
    '  kckchcbk           ',
    ' kwhccbbkk           ',
    'kwshbchcrkkkkkkkk    ',
    'kbskbcchrsrrhcccbkk  ',
    ' kk kccbrssrbchcckkk ',
    '    khcbkrrkbcccbk kk',
    '    kcccbkkbbbbbbk  k',
    '    kbbbkbbbbkbbk   k',
    '     kbkkkkkkkbkk    '
  ];
  const legs=[
    ['    kbkkk    kkkbk','   kbk kbk  kbk kbk','  ksk   kk  kk   ksk','  kk              kk'],
    ['     kbkk   kbkkk','     kbkk   kkkbk','     kskk    kksk','     kk        kk'],
    ['     kkkbk kbkkbk','    kbkkbkkbk  kbk','    kk  kskk   ksk','         kk     kk'],
    ['     kbkk  kkbkkk','    kbkkk  kbkkbk','   ksk  kk kk  ksk','   kk           kk']
  ];
  function renderPixelArt(rows){
    const image=window.kingdomArmy?window.kingdomArmy.surface():document.createElement('canvas');image.width=21;image.height=rows.length;
    const c=image.getContext('2d');
    rows.forEach((row,y)=>[...row].forEach((k,x)=>{
      if(palette[k]){c.fillStyle=palette[k];c.fillRect(x,y,1,1);}
    }));
    return image;
  }
  return {horse:legs.map(pose=>renderPixelArt([...body,...pose]))};
})();
