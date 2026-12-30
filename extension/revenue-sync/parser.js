(() => {
  const normalize=s=>String(s||'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
  function money(value){
    const raw=normalize(value).replace(/€/g,'').trim();
    if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{2})?$/.test(raw))throw Error(`Unrecognised money value: ${raw.slice(0,30)}`);
    const negative=raw.startsWith('-'),[whole,fraction='00']=raw.replace('-','').replaceAll(',','').split('.');
    const result=Number(whole)*100+Number(fraction);if(!Number.isSafeInteger(result)||result>1_000_000_000)throw Error('Payroll amount is too large');return negative?-result:result;
  }
  function calendar(value){
    const m=normalize(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)throw Error('Expected a DD/MM/YYYY pay date');
    const iso=`${m[3]}-${m[2]}-${m[1]}`,d=new Date(iso+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==iso)throw Error('Invalid pay date');return iso;
  }
  const HEADERS={payDate:'pay date',gross:'gross pay',incomeTax:'income tax paid',usc:'usc paid',prsi:'employee prsi paid',lpt:'lpt deducted'};
  function parseTable(headers,rows,employer,year){
    const names=headers.map(h=>normalize(h).toLowerCase());
    const positions=Object.fromEntries(Object.entries(HEADERS).map(([k,label])=>[k,names.indexOf(label)]));
    if(Object.values(positions).some(i=>i<0))throw Error('Payroll table columns changed or are incomplete. No data imported.');
    if(!employer.name||employer.name.length>160||!/^\w{5,20}$/.test(employer.number)||!employer.employmentId||employer.employmentId.length>30)throw Error('Could not identify employer number, name and employment ID. No data imported.');
    const result=[];
    for(const cells of rows){
      if(!cells.length||cells.every(c=>!normalize(c)))continue;
      if(cells.length<headers.length)throw Error('Incomplete payroll row. No data imported.');
      const payDate=calendar(cells[positions.payDate]);
      if(Number(payDate.slice(0,4))!==year)throw Error('This page contains a different tax year. Select the requested year.');
      const record={employerNumber:employer.number.toUpperCase(),employerName:normalize(employer.name),employmentId:normalize(employer.employmentId),taxYear:year,payDate};
      for(const field of ['gross','incomeTax','usc','prsi','lpt'])record[field]=money(cells[positions[field]]);
      const ref=names.indexOf('submission id');if(ref>=0&&normalize(cells[ref]))record.reference=normalize(cells[ref]);result.push(record);
    }
    if(!result.length)throw Error('No individual payroll rows on this page');return result;
  }
  globalThis.ShiftpayRevenueParser=Object.freeze({normalize,money,calendar,parseTable});
})();
