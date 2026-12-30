(function(g){
  'use strict';
  const defs = [
    ['muse','뮤즈','창작·스토리텔링','#A371F7',['duet']],
    ['jarvis','자비스','비서·일정관리','#58A6FF',['muse','duet']],
    ['pickle','피클','리서치·데이터','#3FB950',[]],
    ['claude_code','클로드 코드','코드 검토·자동화','#F0883E',[]],
    ['gemini','제미나이','검수·멀티모달','#79C0FF',[]],
    ['gpt','GPT','전략·기획','#2DD4BF',['duet']],
    ['hark','하크','디자인·시각 자료','#F778BA',[]],
    ['grok','그록','자료 조사','#8B949E',[]],
    ['dot_chatgpt','하상슈','업무 조율·지원','#A5D6FF',[]],
    ['duet','듀엣','문서·보조 업무','#FF7B72',[]]
  ];
  const date = delta => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate()+delta);
    return d.toISOString().slice(0,10);
  };
  const agents_meta={}, telemetry={}, quality={};
  const costs=[.74,1.65,.92,1.21,.58,.87,.34,.42,.62,.24];
  defs.forEach(([id,name,role,color,can_delegate],i)=>{
    agents_meta[id]={name,role,color,can_delegate};
    const cost_usd=costs[i];
    const raw=[.11,.17,.14,.13,.15,.18,.12];
    const series_7d=raw.slice(0,6).map((v,j)=>+(cost_usd*v*(1+((i+j)%3-1)*.12)).toFixed(3));
    series_7d.push(+(cost_usd-series_7d.reduce((s,n)=>s+n,0)).toFixed(3));
    telemetry[id]={
      tokens_in:12280+i*2931,tokens_out:4902+i*1190,
      sessions:5+i,runs:19+i*3,decisions:9+i*2,cost_usd,series_7d
    };
    const tasks_total=i===0?50:29+i*4;
    const tasks_done=i===0?45:Math.round(tasks_total*[.97,.93,.88,.74,.95,.92,.67,.89,.97,.81][i]);
    const avg_quality_30d=i===0?.87:+(.76+((i*7)%20)/100).toFixed(2);
    quality[id]={
      tasks_total,tasks_done,rework_count:i===0?3:1+(i%5),escalations:i===0?2:i%3,
      incidents:i===0?1:i%2,avg_quality_30d,
      quality_series_30d:Array.from({length:7},(_,j)=>({date:date(-Math.round((6-j)*29/6)),score:+Math.min(1,Math.max(0,avg_quality_30d+(j-3)*.011+((i+j)%3-1)*.025)).toFixed(3)}))
    };
  });
  const rows=[
    ['T-001','주간 운영 계획 정리','jarvis','high','done',-1,[]],
    ['T-002','상품 순위 집계 확인','pickle','high','done',0,['T-001']],
    ['T-003','데이터 정확성 검수','gemini','high','in_progress',1,['T-002']],
    ['T-004','모바일 화면 확인','hark','mid','todo',2,['T-003']],
    ['T-005','읽기 쉬운 안내 문구 작성','muse','mid','in_progress',3,['T-001']],
    ['T-006','주간 성과 분석','gpt','mid','blocked',-1,['T-003','T-005']],
    ['T-007','자동화 코드 검토','claude_code','high','todo',5,['T-002']],
    ['T-008','비슷한 서비스 자료 조사','grok','low','todo',7,[]],
    ['T-009','운영 요청 확인','dot_chatgpt','mid','done',0,['T-001']],
    ['T-010','검수 체크리스트 정리','duet','low','todo',4,['T-003','T-005']]
  ];
  const tasks=rows.map(([id,title,assignee,priority,status,delta,depends_on])=>({id,title,assignee,priority,status,due:date(delta),depends_on}));
  const updated_at=new Date().toISOString();
  g.DEMO_DATA={
    isDemo:true,
    telemetry:{updated_at,currency:'USD',agents:telemetry},
    quality:{updated_at,agents:quality,governance:{stale_policies:[{name:'배포 전 검수 기준',last_reviewed:date(-98)},{name:'업무 위임 기준',last_reviewed:date(-112)}],pending_escalations:[{task_id:'T-006',agent:'gpt',reason:'선행 검토 대기'},{task_id:'T-007',agent:'claude_code',reason:'검토 범위 확인'}]}},
    tasks,agents_meta
  };
})(window);
