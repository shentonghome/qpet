'use strict';
const core=require('../shared/petCore');
const agency=require('./agency');
const R=require('../shared/resonance');
function awakeActionIds(state) {
  return core.getBreedPlanToolActions(state.pet.breed);
}
function chatActionIds(state) {
  return core
    .getBreedToolActions(state.pet.breed)
    .filter(
      (id) =>
        ![
          'daze',
          'giggle','shake_hands','keyboard','fortune',
          ...core.sleepStyles,
          'sleep',
          'wake',
          'feed',
          'water',
          'bathe',
          'heal',
          'play',
          'tease',
          'pet',
          'pat'
        ].includes(id)
    );
}
// Stable schema per task and breed. Temporary bans are checked again both at
// normalization and when entering a step, even for a prefetched plan.
const intention = {
  intent: { type: 'string', enum: core.mind.intentTypes },
  ...agency.expressionSchema,
  ...agency.schema,
  style: { type: 'string', enum: ['gentle', 'slow', 'normal', 'eager'] },
  duration: { type: 'number', description: '意图持续秒数，8～300' },
  initiative: { type: 'string', enum: ['normal', 'quiet'] },
  silent: { type: 'boolean', description: '只用身体回应' }
};
function stepSchema(ids) {
  return {
    ...agency.expressionSchema,
    action: { type: 'string', enum: ids },
    seconds: { type: 'number' },
    mode: { type: 'string', enum: ['once', 'hold', 'loop'] },
    say: { type: 'string', description: '可省略，30字内' }
  };
}
function planActionsSchema(ids,limit) {
  return {
    type: 'function',
    function: {
      name: 'plan_actions',
      description: '选择接下来的目标、动作与情绪。最多'+limit+'步，允许安静留白。',
      parameters: {
        type: 'object',
        properties: {
          ...intention,
          occasionTiming:{type:'string',enum:['now','later']},
          next_think_seconds: { type: 'number' },
          steps: {
            type: 'array', maxItems:limit,
            items: { type: 'object', properties: stepSchema(ids), required: ['action'] }
          }
        },
        required: ['steps']
      }
    }
  };
}
function doActionSchema(ids) {
  return {
    type: 'function',
    function: {
      name: 'do_action',
      description: '用宠物动作表达意图，安静陪伴可以不说话。',
      parameters: { type: 'object', properties: { ...stepSchema(ids), ...intention }, required: ['action'] }
    }
  };
}
function modelTools(kind,state,config) {
  const tools = kind === 'sleep'
    ? []
    : kind === 'chat'
      ? [doActionSchema(chatActionIds(state))]
      : [planActionsSchema(awakeActionIds(state),R.profile(config.llm).maxSteps)];
  if (tools.length && config.llm.contextSize < 4096) {
    const fields = tools[0].function.parameters.properties;
    for (const key of ['wish','revisit','occasionTiming','style','duration','score','initiative','onReply','onTimeout','tilt','speed','direction']) delete fields[key];
    if(config.llm.contextSize<=2500){
      const actions=(fields.steps?.items.properties||fields).action;
      const priority=new Set([...core.rhythmOf(state).favorites,'look','sit','loaf','lie','stand','head_tilt','rub','welcome_wag','wave','slow_blink','company','nuzzle','come','flex_paw','wink','gaze','sniff','ear_scout','pounce','play_bow','joy_turn']);
      actions.enum=actions.enum.filter(id=>priority.has(id));
      for(const k of ['watch','goal','silent'])delete fields[k];
    }
    if (fields.steps) {
      delete fields.steps.items.properties.emotion;
      delete fields.steps.items.properties.attention;
      for(const k of ['speed','direction','tilt'])delete fields.steps.items.properties[k];
    }
  }
  return tools;
}
module.exports={modelTools,awakeActionIds,chatActionIds};
