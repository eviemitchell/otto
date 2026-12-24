// Archived workout plans from Otto, replaced on 2026-12-08 by the
// climbing strength / legs / endurance / push plan. This is the old format, where each
// routine listed its exercises inline; the app no longer reads this file.
//
// To bring one back, recreate it with the in-app plan editor (Workouts > edit plan), or add it
// to js/default-plan.js in the current format (exercises in `library`, routines listing ids).
// Logged history is stored by routine id and exercise id, so reusing an exercise's original id
// (for example 'repeaters' or 'density-hangs') brings back its past sessions on the Progress tab.

const workoutPlans = [
  {id:'climbing-a',name:'projecting day',kind:'climbing',exercises:[
    {id:'wrist-curls',name:'wrist curls',kind:'timer-weight',sets:4,work:60,setRest:60,details:'1-minute working, 4 sets.'},
    {id:'repeaters',name:'repeaters',kind:'interval',sets:6,reps:10,work:7,rest:3,setRest:60,details:'Hang 7 seconds, rest 3 seconds, repeat 10 times. Rest 1 minute between sets.'},
    {id:'density-hangs',name:'density hangs',kind:'interval-weight',sets:4,reps:3,work:30,rest:240,setRest:240,assisted:true,details:'30-second hangs, 4-minute rest. 3 reps per set, 4-minute rest between sets.'},
    {id:'climbing-ramp',name:'climbing ramp',kind:'timer',sets:1,duration:1200,details:'20 minutes'},
    {id:'projecting',name:'projecting',kind:'timer',sets:1,duration:2400,details:'40 minutes'},
    {id:'weighted-pullups',name:'pullups',kind:'weight-reps',sets:1,assisted:true},
    {id:'face-pulls',name:'face pulls',kind:'weight-reps',sets:1},
    {id:'bicep-curls',name:'bicep curls',kind:'weight-reps',sets:1}
  ]},
  {id:'climbing-b',name:'volume day',kind:'climbing',exercises:[
    {id:'wrist-curls',name:'wrist curls',kind:'timer-weight',sets:4,work:60,setRest:60,details:'1-minute working, 4 sets.'},
    {id:'repeaters',name:'repeaters',kind:'interval',sets:6,reps:10,work:7,rest:3,setRest:60,details:'Hang 7 seconds, rest 3 seconds, repeat 10 times. Rest 1 minute between sets.'},
    {id:'boulder-pyramid',name:'boulder pyramid on the minute',kind:'timer',sets:1,duration:1800,details:'30 minutes'},
    {id:'max-hangs',name:'max hangs',kind:'interval-weight',sets:1,reps:6,work:10,rest:120,setRest:0,details:'10-second hangs, 2-minute rest. 6 reps.'},
    {id:'rdls',name:'romanian deadlift',kind:'weight-reps',sets:5,reps:5,details:'5 sets of 5'},
    {id:'cable-crunch',name:'cable crunch',kind:'weight-reps',sets:3,reps:10,details:'3 sets of 10 reps'}
  ]},
  {id:'climbing-c',name:'techy day',kind:'climbing',exercises:[
    {id:'wrist-curls',name:'wrist curls',kind:'timer-weight',sets:4,work:60,setRest:60,details:'1-minute working, 4 sets.'},
    {id:'repeaters',name:'repeaters',kind:'interval',sets:6,reps:10,work:7,rest:3,setRest:60,details:'Hang 7 seconds, rest 3 seconds, repeat 10 times. Rest 1 minute between sets.'},
    {id:'density-hangs',name:'density hangs',kind:'interval-weight',sets:4,reps:3,work:30,rest:240,setRest:240,assisted:true,details:'30-second hangs, 4-minute rest. 3 reps per set, 4-minute rest between sets.'},
    {id:'boulder-triples',name:'boulder triples',kind:'reps',sets:3,reps:3,details:'Climb the same boulder 3 times with 1-minute rest. Rest 3 minutes between sets.'},
    {id:'bench',name:'bench',kind:'weight-reps',sets:1},
    {id:'tricep-dips',name:'tricep dips',kind:'weight-reps',sets:1,assisted:true},
    {id:'lat-raise',name:'lat raise',kind:'weight-reps',sets:1},
    {id:'cable-crunch',name:'cable crunch',kind:'weight-reps',sets:3,reps:10,details:'3 sets of 10 reps'}
  ]},
  {id:'home-a',name:'home a',kind:'home',exercises:[
    {id:'density-hangs',name:'density hangs',kind:'interval-weight',sets:4,reps:3,work:30,rest:240,setRest:240,assisted:true,details:'30-second hangs, 4-minute rest. 3 reps per set, 4-minute rest between sets.'},
    {id:'wrist-curls',name:'wrist curls',kind:'timer-weight',sets:4,work:60,setRest:60,details:'1-minute working, 4 sets.'},
    {id:'dumbbell-row',name:'dumbbell row',kind:'weight-reps',sets:1},
    {id:'scapular-pushups',name:'scapular pushups',kind:'weight-reps',sets:1},
    {id:'pistol-squats',name:'pistol squats',kind:'weight-reps',sets:1},
    {id:'cable-crunch',name:'cable crunch',kind:'weight-reps',sets:3,reps:10,details:'3 sets of 10 reps'},
    {id:'plank',name:'plank',kind:'timer',sets:3,duration:60,details:'1 minute, 3 reps.'}
  ]},
  {id:'home-b',name:'home b',kind:'home',exercises:[
    {id:'density-hangs',name:'density hangs',kind:'interval-weight',sets:4,reps:3,work:30,rest:240,setRest:240,assisted:true,details:'30-second hangs, 4-minute rest. 3 reps per set, 4-minute rest between sets.'},
    {id:'wrist-curls',name:'wrist curls',kind:'timer-weight',sets:4,work:60,setRest:60,details:'1-minute working, 4 sets.'},
    {id:'lat-pulldowns',name:'lat pulldowns',kind:'weight-reps',sets:1},
    {id:'chest-supported-row',name:'chest-supported row',kind:'weight-reps',sets:1},
    {id:'tricep-pushdown',name:'tricep pushdown',kind:'weight-reps',sets:1},
    {id:'cable-crunch',name:'cable crunch',kind:'weight-reps',sets:3,reps:10,details:'3 sets of 10 reps'},
    {id:'deadbug',name:'deadbug',kind:'timer',sets:3,duration:60,details:'1 minute, 3 reps.'}
  ]}
];
