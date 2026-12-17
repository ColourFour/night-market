// Version 1. Keep the canonical option indices stable for the dashboard and old submissions.
// The browser shuffles factual choices, never the order of the response scale.
export const text = (s,language='en') => language==='zh' && s.includes('|') ? s.split('|')[1] : s.split('|')[0];
export const survey = [
  'Never|从未', 'On 1 day|有 1 天', 'On 2–3 days|有 2–3 天', 'On 4–7 days|有 4–7 天'
];
const habit=(question,tag,extra=false)=>({kind:extra?'detail':'habit',question,tag,options:survey});
const meme=(question,options,note)=>({kind:'meme',question,options,note});
const core=[
  habit('You unlocked your phone to do one thing. How often did you end up scrolling before doing it?|你为做一件事解锁手机，却在做之前先刷起了内容。有几天这样？','Autopilot|下意识刷手机'),
  meme('A friend texts “I’m cooked” five minutes before a presentation. What do they mean?|朋友在演讲前五分钟发来“I’m cooked”。对方想说什么？',
   ['I’m in trouble.|我完了。','I’ve got this.|我稳了。','I have news.|我有新消息。','I’m going last.|我最后上。'],'Here, “cooked” means expecting things to go badly.|这里的 cooked 是觉得自己要完了。'),
  habit('How often did “one last clip” turn into at least 15 more minutes?|有几天，你说“最后一个视频”，结果又看了至少 15 分钟？','Overrun|超时'),
  meme('The group chat agrees that a film is brilliant. Someone replies “+1”. What are they doing?|群聊里大家都说电影好看，有人回了“+1”。什么意思？',
   ['Agreeing|表示赞同','Inviting a guest|邀请朋友','Rating it one star|给一星','Asking for a sequel|想看续集'],'It adds one more voice to the same opinion.|表示“我也这样认为”。'),
  habit('How often did you reopen the same feed within a minute of closing it, without a new alert?|有几天，你在没有新通知的情况下，关掉信息流不到一分钟又打开了？','Reopening|反复打开'),
  meme('Someone misses an empty goal and writes “−1,000 aura.” What did they just lose?|有人空门踢偏，发了句“−1,000 aura”。他们丢了什么？',
   ['Cool points|面子和气场','Followers|粉丝','A tournament ranking|比赛排名','A betting streak|连胜纪录'],'Aura points are imaginary units of cool. The missed goal is real.|气场值是网友虚构的，球没进是真的。'),
  habit('How often did you scroll through short videos while watching a different show or livestream?|有几天，你一边看节目或直播，一边又在刷短视频？','Second screen|双屏'),
  meme('Under a 40-minute video the top comment says “课代表” (class rep) and lists five timestamps. Why thank this person?|一段 40 分钟视频的热评里，“课代表”列了五个时间点。大家为什么感谢这位网友？',
   ['They indexed the useful bits.|整理了重点。','They own the channel.|他们是账号主人。','They checked attendance.|他们在点名。','They made the soundtrack.|他们制作了配乐。'],'In many Chinese comment sections, 课代表 is a playful title for the person who summarizes the post.|“课代表”常指在评论区帮大家总结重点的人。'),
  habit('How often did scrolling push bedtime back by at least half an hour?|有几天，你因为刷手机比原计划晚睡了至少半小时？','Bedtime|推迟睡觉'),
  meme('A video freezes on a terrible idea. The comments say “let them cook.” What is the audience asking for?|视频停在一个看起来很糟的点子上。评论说“let them cook”，大家想怎样？',
   ['Give the idea a chance.|让他们先试试。','Take the video down.|让他们删掉视频。','Reveal the result now.|立刻公布结果。','Explain why it failed.|解释失败原因。'],'The phrase asks everyone to let the person finish before judging.|先让对方做完再评价。'),
  habit('How often did you scroll during a conversation and then need someone to repeat what they said?|有几天，你聊天时刷手机，之后得请对方再说一遍？','Lost thread|没听清'),
  meme('A photo shows a very fancy café. The caption says “Expectation.” What comes next in this meme?|一张精美的咖啡馆照片写着“理想”。按这个梗，下一张通常是什么？',
   ['The disappointing reality|让人失望的现实','The price list|价目表','A poll about the décor|装修投票','A sponsor’s logo|赞助商标志'],'The usual punchline is the gap between expectation and reality.|笑点来自理想与现实之间的落差。')
];
const culture=[
 ['A friend says “I need a 饭搭子 (fàn dā zi) near work.” What are they looking for?|朋友说“我需要一个单位附近的饭搭子”。他们想找什么？',
 ['Someone to have meals with|一起吃饭的人','A restaurant discount|餐厅折扣','A private chef|私人厨师','A delivery driver|外卖员'],'A 搭子 is a companion for a particular activity.|搭子是一起做某件事的伙伴。'],
 ['A group chat erupts in “55555” in a Thai meme. What reaction is intended?|泰语梗图下的“55555”通常表示什么？',
 ['Laughter|大笑','Crying|哭泣','A perfect rating|满分','Impatience|不耐烦'],'Five sounds like “ha” in Thai. In Chinese chats the same digits can sound like sobbing.|泰语的“五”读起来像 ha，而中文语境的 555 可能表示哭声。'],
 ['A 2000s forum post promises a leaked trailer. You click and get an upbeat 1980s music video. What just happened?|老论坛说有新预告片，你点开却看到一段欢快的八十年代音乐录像。这是什么梗？',
 ['A Rickroll|瑞克摇','A stitched reply|拼接回复','A soft launch|低调官宣','A speedrun|速通'],'A Rickroll disguises the destination of a link as something you wanted to see.|瑞克摇是把一个音乐视频伪装成你想看的链接。'],
 ['A Filipino friend replies “sana all” under photos of a surprise holiday. Which reply fits best?|一位菲律宾朋友在惊喜假期照片下说“sana all”。哪种理解最贴切？',
 ['Wish that happened to me too!|我也想有这样的好运！','Everyone has arrived.|大家都到了。','That happened last year.|那是去年的事。','Please tag everyone.|请标记所有人。'],'In this context it is a playful wish to share someone’s good fortune.|在这里是一种羡慕的表达，希望自己也有同样的好运。'],
 ['A friend captions a photo of a broken chair balanced on textbooks “jugaad.” Which idea fits?|有人给用课本垫起来的坏椅子配文“jugaad”。什么意思？',
 ['An improvised fix|就地取材想出的办法','A luxury upgrade|豪华升级','A formal complaint|正式投诉','A scheduled repair|预约维修'],'In this Hindi usage, jugaad is an inventive workaround with what is available.|这里的印地语 jugaad 指用手头资源想出的巧办法。'],
 ['A Chinese video asks viewers to “一键三连”. Which three actions does this usually mean on Bilibili?|在哔哩哔哩，“一键三连”通常是哪三件事？',
 ['Like, coin, favorite|点赞、投币、收藏','Share, follow, reply|分享、关注、回复','Watch, pause, rewind|观看、暂停、倒带','Follow, like, donate|关注、点赞、打赏'],'On Bilibili the trio is likes, coins and favorites.|三连就是点赞、投币和收藏。'],
 ['An old German-language forum reply says “TLDR” and then one sentence in English. What follows that label?|旧论坛有人写“TLDR”，然后跟了一句话。那句话通常是什么？',
 ['A short summary|简短总结','A correction|更正','An invitation|邀请','A warning about spoilers|剧透警告'],'“Too long, didn’t read” became a label for a brief summary.|它原意是“太长没读”，后来也用来引出摘要。'],
 ['You give a friend one chip. They grab a handful and claim “Fanum tax.” What rule are they invoking?|你给朋友一片薯片，他们却抓了一把，说这是“Fanum tax”。他们拿什么当理由？',
 ['Friends get a cut of your food.|朋友有权分你的零食。','The oldest person eats first.|年纪最大的人先吃。','Anyone filming gets a refund.|拍摄的人可以退款。','The last chip is lucky.|最后一片有好运。'],'The running joke is charging your friends an unofficial food tax.|朋友之间开玩笑收取“食物税”。']
].map(([question,options,note])=>({kind:'culture',question,options,note}));
const extra=[
 ['You went looking for a specific answer and stayed on unrelated videos after you found it.','查到答案后，你还继续看无关视频。','Search detour|搜索绕路'],
 ['You skipped a video you wanted to watch because the opening felt too slow.','你本来想看某段视频，却因为开场太慢而划走。','Slow starts|慢开头'],
 ['You opened a comment section before you had formed your own opinion about a video.','你还没形成自己的看法就先打开了评论区。','Comments first|先看评论'],
 ['You checked a notification during reading, then had to reread the same paragraph.','你阅读时看了一条通知，回来后不得不重读同一段。','Rereading|重复阅读'],
 ['You moved between at least three feeds in a single ten-minute break.','你在一次十分钟的休息里切换了至少三个信息流。','Switching|来回切换'],
 ['You watched a video again because you missed what happened while reading the comments.','你读评论时错过了视频内容，只好重看。','Rewatching|重看'],
 ['You started scrolling during a wait shorter than a minute, such as waiting for a lift.','不到一分钟的等待，比如等电梯时，你也开始刷手机。','Micro-breaks|短暂等待'],
 ['You ignored a screen-time reminder or your own planned stopping point to keep scrolling.','你忽略了使用时长提醒或自己定的结束时间，继续刷。','Stopping points|停止时间']
].map(([en,zh,tag])=>habit(en+'|'+zh,tag,true));
export const notices=[
 {title:'Night photography walk|夜间摄影活动',posts:[
 ['16:05','The photo walk is still on for Friday. Meet at the east gate at 18:20. The last bus leaves at 20:15. The west gate is closed for repairs.|周五摄影活动照常。18:20 在东门集合，末班车 20:15 开。西门维修关闭。'],
 ['16:18','Tripods are optional. Bring a student or staff card to borrow a camera. Blue wristbands are for camera loans. Green ones are for the darkroom.|三脚架自愿携带。借相机要带学生证或工作证。蓝色腕带用于借相机，绿色腕带用于暗房。'],
 ['16:40','Update from the organizer. The gate is crowded, so meet at the library steps instead. Same time. The return bus now leaves ten minutes earlier. No other changes.|组织者更新。门口人多，改在图书馆台阶集合，时间不变。返程车提前十分钟发车，其他不变。']
 ],questions:[
 ['Where is the final meeting point?|最终集合地在哪？','Library steps|图书馆台阶','East gate|东门','West gate|西门','Darkroom|暗房','The last message moved the meeting point.|最后一条消息改了集合地点。'],
 ['When do you meet?|几点集合？','18:20','18:10','18:40','18:15','Only the bus time changed.|只有发车时间改变。'],
 ['Which wristband is for borrowing a camera?|借相机是哪种腕带？','Blue|蓝色','Green|绿色','Neither|都不是','Either color|任意颜色','Green was for the darkroom.|绿色用于暗房。'],
 ['What do you need to borrow a camera?|借相机要带什么？','Student or staff card|学生证或工作证','Tripod|三脚架','Cash deposit|押金','Phone charger|手机充电器','The tripod was optional.|三脚架可以不带。'],
 ['When does the return bus leave now?|返程车现在几点发车？','20:05','20:15','20:25','20:10','Ten minutes before 20:15 is 20:05.|20:15 提前十分钟是 20:05。']
 ]},
 {title:'Saturday sound check|周六试音',posts:[
 ['10:02','The Saturday music showcase starts with a sound check at 14:35 in Hall B. Our shuttle back leaves at 17:40. Hall A is being painted.|周六音乐展演 14:35 在 B 厅开始试音，返程接驳车 17:40 开。A 厅正在刷漆。'],
 ['10:20','Headphones are optional. Show your booking email to collect a microphone. Orange badges are for the recording booth. Purple badges are for microphone loans.|耳机自愿携带。出示预约邮件领取麦克风。橙色胸牌用于录音间，紫色胸牌用于借麦克风。'],
 ['10:45','Organizer update. Sound check moves to Studio 3 because of an echo. Start time unchanged. Our return shuttle has moved forward by ten minutes. Everything else stays the same.|组织者更新。因有回音，试音改到 3 号工作室，开始时间不变。返程车提前十分钟，其他不变。']
 ],questions:[
 ['Where is the final sound check?|最终在哪试音？','Studio 3|3 号工作室','Hall A|A 厅','Hall B|B 厅','Recording booth|录音间','The echo prompted a venue change.|因为回音改了地点。'],
 ['When does sound check begin?|试音几点开始？','14:35','14:25','14:45','14:30','The start time did not change.|开始时间没变。'],
 ['Which badge is for a microphone?|借麦克风用哪种胸牌？','Purple|紫色','Orange|橙色','Neither|都不是','Either color|任意颜色','Orange was for the booth.|橙色用于录音间。'],
 ['What must you show to get a microphone?|领麦克风要出示什么？','Booking email|预约邮件','Headphones|耳机','Bus ticket|车票','Student ID|学生证','The email confirms the booking.|邮件证明已预约。'],
 ['What is the revised departure time?|新的返程时间是几点？','17:30','17:40','17:50','17:35','Subtract ten minutes from 17:40.|17:40 减去十分钟。']
 ]}
];
export const buzz=[
 'Group chat · 47 new messages|群聊 · 47 条新消息',
 'Trending · Someone just remixed the school bell|热榜 · 有人把学校铃声做成了混音',
 'Flash sale · 3 items left in your size|限时优惠 · 你的尺码还剩 3 件'
];

// Fictional posts. Each screen keeps the relevant evidence in view.
export const cases=[
 ['“Our entire school is addicted.”|“全校都上瘾了。”',
 'At 23:40 a student posts a poll in a short-video fan group. 240 members see it. Of 60 voters, 48 say they watched after midnight last week. The school has 1,200 people.|23:40，一名学生在短视频爱好群发起投票。240 人看到，60 人投票，48 人称上周午夜后看过视频。全校有 1200 人。',
 [
 ['What percentage of voters watched after midnight?|投票者中有多少人在午夜后看过视频？','80%','20%','4%','25%','48 ÷ 60 = 80%.'],
 ['What proportion of people who saw the poll voted?|看到投票的人中有多少参加了？','25%','80%','20%','5%','60 ÷ 240 = 25%.'],
 ['What is the strongest objection to applying 80% to the school?|用 80% 代表全校最大的问题是什么？','The group and volunteers may be unusual.|群体和自愿投票者可能不典型。','The school size is even.|全校人数是偶数。','Only midnight counts as late.|只有午夜才算晚。','The percentage should be a decimal.|百分数应改成小数。','Fans who respond to a late poll may have different habits from other people.|深夜愿意投票的爱好者可能和其他人的习惯不同。'],
 ['You have time for only 60 invitations. Which plan better represents the school?|只能邀请 60 人，怎样更能代表全校？','Randomly sample each group in proportion to its size.|按各群体人数比例随机抽样。','Use the first 60 people through one gate.|选最早进某校门的 60 人。','Repeat at noon in the same group.|在原群中午再发。','Invite the 60 original voters.|再邀请原来的 60 人。','Sample from the target population and track who responds. Even then, watching late cannot diagnose addiction.|从目标人群抽样并记录回复情况。即使如此，晚看视频也不能诊断成瘾。']
 ]],
 ['“Our thumbnail doubled engagement.”|“新封面让互动翻倍。”',
 'On Monday the old cover got 800 views and 64 likes. On Saturday a new cover on the same clip got 2,400 views and 120 likes. Weekend traffic included many new visitors.|周一旧封面 800 次观看、64 赞。周六同一视频换封面，2400 次观看、120 赞。周末来了很多新访客。',
 [
 ['Which cover got more likes per 100 views?|哪个封面每百次观看获赞更多？','Old, by 3 likes|旧封面，多 3 赞','New, by 3 likes|新封面，多 3 赞','New, by 56 likes|新封面，多 56 赞','They tied.|一样。','64/800 = 8%. 120/2400 = 5%.'],
 ['How did the number of likes change relative to Monday?|相比周一，点赞总数增加百分之几？','+87.5%','+56%','+187.5%','+46.7%','The increase is 56 likes. Divide by the original 64.|多了 56 赞，除以原来的 64。'],
 ['Can we calculate which cover persuaded more people who saw it to open the clip?|能算出哪个封面让看见它的人更愿意点开吗？','No. Cover impressions are missing.|不能，缺少封面展示次数。','Yes. Compare likes per view.|能，比较点赞率。','Yes. Compare views alone.|能，只比较观看量。','No. We need comment counts.|不能，需要评论数。','Click-through rate needs the number of opportunities to click.|点击率需要知道有多少次点击机会。'],
 ['How would you isolate the cover’s effect on clicks?|怎样单独检验封面对点击的影响？','Randomly show each viewer one version at the same time of day.|同一时段随机给每位观众看一个版本。','Give new visitors only the new cover.|新访客只看新封面。','Keep posting on different days until one wins.|不同日子不断发到一方赢。','Ask only people who liked it.|只问点赞的人。','Simultaneous random assignment limits differences in audience and timing.|同时随机分组有助于减少受众和时间差异。']
 ]],
 ['“The typical person spends two hours scrolling.”|“一般人每天刷两小时。”',
 'Seven volunteers show their time in one app yesterday, in minutes. 10, 15, 20, 25, 30, 40, 700. The last person says the app was playing overnight.|七名志愿者昨天某应用的时长（分钟）为 10、15、20、25、30、40、700。最后一人说应用整夜都在播放。',
 [
 ['Which calculation produced the headline?|标题采用了哪种算法？','Mean|平均数','Median|中位数','Range|极差','Mode|众数','840 ÷ 7 = 120 min.'],
 ['What is the median?|中位数是多少？','25 min','20 min','30 min','120 min','The fourth value splits the seven sorted times.|排序后第 4 个数在中间。'],
 ['Which check matters most before calling this “scrolling time”?|称它为“刷视频时长”前，最该弄清什么？','Whether unattended playback counts|无人观看的播放是否计时','Whether the list is sorted|数列是否排序','Whether the phone is new|手机是否新款','Whether 700 is divisible by 7|700 能否被 7 整除','An open app can measure something different from active use.|应用开启时长与主动使用可能不同。'],
 ['What is a fair way to report the unusual observation?|怎样公平地处理异常值？','Explain the issue and show results with and without it.|说明原因，同时报告含与不含它的结果。','Delete it because it is inconvenient.|碍事就删掉。','Replace it with the median without comment.|悄悄换成中位数。','Say everyone spends at least 120 minutes.|称每人至少用了 120 分钟。','Without it, the mean is about 23 minutes. Explain the definition before excluding anyone.|去掉后均值约 23 分钟。排除数据前先说明定义。']
 ]],
 ['“Turning off alerts improved memory.”|“关闭通知提高了记忆力。”',
 'A class recalls 5 of 10 facts on average with alerts on. They study the exact same facts again, then recall 8 of 10 with alerts off. Everyone does the tasks in that order.|一个班开通知时平均记住 10 条中的 5 条。再次学习完全相同的内容，关闭通知后平均记住 8 条。所有人顺序相同。',
 [
 ['How large was the average gain in percentage points?|平均提高了多少个百分点？','30','60','3','8','80% − 50% = 30 percentage points.|80% − 50% = 30 个百分点。'],
 ['What other explanation fits the gain?|还有什么可能解释这一进步？','They had already seen the facts.|他们已经看过这些内容。','The first score must be wrong.|第一次成绩必定错误。','Every person gained exactly three.|每个人都正好多记三条。','Alerts had no effect at all.|通知绝对没有影响。','Practice and the change in alerts happened together.|练习与通知变化同时发生。'],
 ['What is the best redesign if everyone must try both conditions?|每人都要试两种条件，怎样重新设计最好？','Use matched lists and randomize both order and list pairing.|用难度匹配的内容，随机安排顺序和配对。','Give the easier list only with alerts off.|关通知只用简单题。','Keep the same order and double the class size.|顺序不变，人数翻倍。','Tell everyone what result you want.|告诉大家你想要的结果。','Balancing order and material helps separate those effects from the condition.|平衡顺序和材料，有助于区分它们与实验条件的影响。'],
 ['Which data let you count how many people got worse?|用什么数据能数出多少人表现变差？','Each person’s paired scores|每个人配对的两次得分','Only the two averages|只有两次平均数','Only the class size|只有班级人数','Only the two highest scores|只有两次最高分','The mean can rise while some individuals decline.|均值上升时，部分人的成绩也可能下降。']
 ]],
 ['“Heavy scrollers win our meme quiz.”|“爱刷手机的人梗测验更强。”',
 'Fictional pass counts. Students who scroll more pass 36/60, students who scroll less pass 7/10. Adults who scroll more pass 2/10, adults who scroll less pass 18/60.|虚构通过人数。学生多刷组 36/60，少刷组 7/10。成人多刷组 2/10，少刷组 18/60。',
 [
 ['Pool everyone. Which group has the higher pass rate?|合并所有人后，哪组通过率更高？','More scrolling, 38/70|多刷组，38/70','Less scrolling, 38/70|少刷组，38/70','They tie at 25/70.|两组都是 25/70。','The totals cannot be compared.|无法比较总数。','More scrolling gives 38 passes. Less gives 25. Each group has 70 people.|多刷组 38 人通过，少刷组 25 人通过，每组均 70 人。'],
 ['Now compare within each age group. What changes?|按年龄分别比较，结果如何？','Less scrolling leads in both.|两类都是少刷组更高。','More scrolling leads in both.|两类都是多刷组更高。','The student groups tie.|学生两组相同。','The adult groups tie.|成人两组相同。','Students 70% vs 60%. Adults 30% vs 20%.|学生 70% 对 60%，成人 30% 对 20%。'],
 ['Give students and adults equal weight in both groups. What are the adjusted pass rates, more vs less?|两个组里学生和成人各占一半。调整后的通过率（多刷、少刷）是多少？','40% vs 50%','50% vs 40%','54% vs 36%','60% vs 70%','Average 60% with 20%, then 70% with 30%.|先求 60% 与 20% 的均值，再求 70% 与 30% 的均值。'],
 ['What should the author tell readers?|作者该向读者说明什么？','Different group mixes reverse the overall comparison.|群体构成不同使总体比较反转。','Scrolling causes better memory.|刷手机使记忆更好。','One table must be fake.|某张表一定造假。','Every student uses the same apps.|每名学生都用相同应用。','This is Simpson’s paradox. Both the pooled and within-group rates are real calculations.|这是辛普森悖论。合并和分组的计算都可以正确。']
 ]]
];
function check(row,kind,extra){
  return {kind,question:row[0],options:row.slice(1,5),note:row[5],...extra};
}
function recall(scenario,noisy){
  const condition=noisy?'busy':'quiet';
  const block={scenario,condition};
  return [{...block,kind:'predict',question:'Without checking again, how many of the next five questions do you expect to get right?|不回看，你觉得接下来五题能答对几题？',options:['0','1','2','3','4','5']},
    ...notices[scenario].questions.map(row=>check(row,condition,block))];
}
export function round(mode,variant=0){
  if(mode==='quick')return core.slice();
  if(mode!=='deep'||!Number.isInteger(variant)||variant<0||variant>3)throw Error('Unknown form');
  const first=variant%2, noisy=variant>=2;
  return [...core,...recall(first,noisy),...culture,...extra,...recall(1-first,!noisy),
    ...cases.flatMap((c,index)=>c[2].map(row=>check(row,'evidence',{caseIndex:index})))];
}
export function score(items,picks){
  if(!Array.isArray(picks)||items.length!==picks.length)throw Error('Incomplete response');
  const totals={habit:0,meme:0,culture:0,detail:0,quiet:0,busy:0,evidence:0};
  items.forEach((item,i)=>{
    const a=picks[i];
    if(!Number.isInteger(a)||a<0||a>=item.options.length)throw Error('Unknown answer');
    if(item.kind==='predict') totals[item.condition+'Prediction']=a;
    else totals[item.kind]+=isScale(item)?a:Number(a===0);
  });
  const {habit:habits,meme:hits}=totals;
  const value=Math.round((habits+2*hits)*100/30);
  let rankIndex=[20,40,60,80,95].filter(t=>value>=t).length;
  if(hits>=5&&habits<=5)rankIndex=6;
  if(hits<=1&&habits>=13)rankIndex=7;
  return {value,hits,habits,rankIndex,...totals};
}
export const isScale=item=>['habit','detail'].includes(item.kind);
export const roles=['Prefer not to say|不透露','Student|学生','Teacher|教师','Other|其他'];
export const names={habit:'Scroll habits|刷屏习惯',meme:'Meme lore|网络梗',predict:'Prediction|预测',culture:'Across the internet|跨文化网络用语',detail:'Digital routines|日常习惯',quiet:'Quiet recall|安静回忆',busy:'Busy recall|干扰回忆',evidence:'Feed forensics|信息判断'};
export const ranks=[
  ['Grass toucher|户外达人','You can stand in a queue without taking out your phone. Historians want to interview you.|排队居然不用掏手机，历史学家想采访你。'],
  ['Lightly toasted|轻微上头','You still remember why you unlocked your phone. Usually.|你还记得自己为什么解锁手机。大多数时候。'],
  ['Feed regular|常驻网友','You speak two languages. Everyday conversation and the comment section.|你精通两种语言。日常用语和评论区用语。'],
  ['Chronically online|长期在线','You saw the post, the remix and the apology. The original went up eight minutes ago.|原帖、二创、道歉视频你都看了。原帖才发了八分钟。'],
  ['Fully cooked|彻底上头','Your screen time report needs an intermission. Your thumb has its own fitness goals.|你的屏幕使用报告得分上下集看。你的大拇指有自己的健身计划。'],
  ['Final boss of rot|刷屏终极首领','The algorithm checks your account every morning to see what’s trending.|算法每天早上都先看你账号，才知道什么流行。'],
  ['Offline scholar|离线学者','You know the memes and still put your phone down. Are you studying us?|你既懂梗又能放下手机。你在研究我们吗？'],
  ['Niche scroller|小众刷屏家','All that scrolling and barely a meme in sight. Eight hours of woodworking?|刷那么久却几乎没碰到梗。看了八小时木工吗？']
];
