// Desktop and Android resolve only these bundled destinations by ID.
(function(root){
  'use strict';
  const pages={
    glm:{
      login:'https://bigmodel.cn/login',
      keys:'https://bigmodel.cn/usercenter/proj-mgmt/apikeys',
      guide:'https://docs.bigmodel.cn/cn/guide/start/quick-start'
    },
    siliconflow:{
      login:'https://cloud.siliconflow.cn/',
      keys:'https://cloud.siliconflow.cn/account/ak',
      guide:'https://docs.siliconflow.cn/docs/userguide/quickstart'
    },
    doubao:{
      login:'https://ark.volcengine.com/',
      keys:'https://ark.volcengine.com/region:cn-beijing/apiKey',
      guide:'https://docs.volcengine.com/docs/ark/free-tokens-only-mode?lang=zh',
      quota:'https://ark.volcengine.com/region:cn-beijing/openManagement'
    },
    modelscope:{
      login:'https://www.modelscope.cn/login',
      keys:'https://modelscope.cn/my/myaccesstoken',
      guide:'https://www.modelscope.cn/docs/model-service/API-Inference/intro'
    },
    bailian:{
      login:'https://account.aliyun.com/login/login.htm',
      keys:'https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key',
      guide:'https://help.aliyun.com/zh/model-studio/new-free-quota'
    },
    minimax:{
      login:'https://platform.minimax.cn/login',
      keys:'https://platform.minimax.cn/console/keys',
      guide:'https://platform.minimax.cn/docs/guides/quickstart-preparation'
    },
    kimi:{
      login:'https://platform.kimi.com/login',
      keys:'https://platform.kimi.com/console/api-keys',
      guide:'https://platform.kimi.com/docs/get-api-key'
    },
    deepseek:{login:'https://platform.deepseek.com/sign_in',keys:'https://platform.deepseek.com/api_keys',guide:'https://api-docs.deepseek.com/zh-cn/'},
    openai:{login:'https://platform.openai.com/login',keys:'https://platform.openai.com/api-keys'},
    claude:{login:'https://platform.claude.com/login',keys:'https://platform.claude.com/settings/keys'},
    xai:{login:'https://console.x.ai/',keys:'https://console.x.ai/team/default/api-keys',guide:'https://docs.x.ai/developers/quickstart'},
    openrouter:{login:'https://openrouter.ai/sign-in',keys:'https://openrouter.ai/settings/keys'}
  };
  for(const links of Object.values(pages))Object.freeze(links);
  Object.freeze(pages);
  if(typeof module==='object'&&module.exports)module.exports=pages;
  else root.QPetProviderPages=pages;
})(globalThis);
