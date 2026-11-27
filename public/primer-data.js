/* 疾病概要（发热性中性粒细胞减少 FN · 小粒护宝 FnPal · CX-006）
 * 四段固定顺序：definition → evidence → landscape → trend
 * 仅陈述公开指南与实采事实，不作诊断或个体推荐。 */
window.DISEASE_PRIMER = {
  disease: '发热性中性粒细胞减少（Febrile Neutropenia, FN）',
  brand: '小粒护宝 FnPal',
  updated: '2026-11-27',
  disclaimer: '本概要基于 NCCN / IDSA / ASCO / ESMO 公开指南与本地整理资料撰写（当前 0 患者访谈 · 0 临床审核），仅供患者及照护者急诊识别与复诊沟通准备，不构成诊断、风险分层裁定或个体化用药推荐。',
  sections: [
    {
      id: 'definition',
      title: '1. 定义',
      intro: '发热性中性粒细胞减少（Febrile Neutropenia, FN）是肿瘤化疗或骨髓抑制治疗后最常见的急危重症之一，核心特征为口腔/耳温等非肛温测得发热达到阈值，同时伴外周血中性粒细胞绝对值（ANC）显著下降。',
      points: [
        '发热与粒缺阈值（IDSA / NCCN / ESMO 通用口径）：单次口温（或等效非肛温）≥38.3°C（101°F），或持续 ≥38.0°C（100.4°F）至少 1 小时；同时 ANC <0.5×10⁹/L（<500/μL），或预期 48 小时内将降至 <0.5×10⁹/L。',
        '双红线安全警示：① 首剂经验性广谱静脉抗菌药物需在到达急诊或确认 FN 后 60 分钟内给药（<60min 黄金窗），切勿等待血培养或全套化验结果回示；② 粒缺期严禁测量肛温、严禁灌肠及直肠指检，避免黏膜破损引发革兰阴性菌或厌氧菌败血症。',
        '客观要素记录（不作裁定）：临床常采集 MASCC 与 CISNE 评分所需客观要素（如年龄、门诊起病、血压、脱水、黏膜炎、ECOG 体能、单核细胞计数等）及双套血培养（外周静脉 + 中心静脉导管），本工作台仅照录客观事实。'
      ],
      sources: [
        {
          org: 'IDSA',
          doc: 'Clinical Practice Guideline for the Use of Antimicrobial Agents in Neutropenic Patients with Cancer',
          version: 'IDSA Guideline',
          original: true,
          kind: 'fulltext',
          url: 'https://academic.oup.com/cid/article/52/4/e56/382256',
          note: 'IDSA 粒缺伴发热抗菌药物应用权威指南全文'
        },
        {
          org: 'ESMO',
          doc: 'Management of Febrile Neutropaenia: ESMO Clinical Practice Guidelines',
          version: 'ESMO CPG',
          original: true,
          kind: 'fulltext',
          url: 'https://www.annalsofoncology.org/article/S0923-7534(19)34183-3/fulltext',
          note: 'ESMO 发热性中性粒细胞减少临床实践指南全文'
        }
      ]
    },
    {
      id: 'evidence',
      title: '2. 医学资料规范和指南情况',
      intro: '本工作台对照国际权威学会公开指南规范设计字段结构，明确标注原件与入口状态，所有风险分层与抗菌药物调整决策均归急诊与血液/肿瘤主诊医生。',
      table: {
        head: ['机构', '文件', '版本 / 年份', '原件状态', '本台的用途'],
        rows: [
          ['IDSA', '粒缺伴发热抗菌药物临床实践指南', '2010 / 现行基础', { url: 'https://academic.oup.com/cid/article/52/4/e56/382256', kind: 'fulltext', text: '官方全文 ↗' }, '对齐体温/ANC 阈值、1h 抗菌窗、双套血培养与禁肛温红线'],
          ['ESMO', '发热性中性粒细胞减少临床实践指南', '2016 / 现行参考', { url: 'https://www.annalsofoncology.org/article/S0923-7534(19)34183-3/fulltext', kind: 'fulltext', text: '官方全文 ↗' }, '规范 MASCC/CISNE 客观要素记录与抗感染阶梯字段'],
          ['ASCO', 'WBC Growth Factors (G-CSF) 临床实践指南更新', 'ASCO / JCO', { url: 'https://ascopubs.org/doi/10.1200/JCO.2015.62.3488', kind: 'fulltext', text: '官方摘要/全文入口 ↗' }, '对齐短效与长效 G-CSF 一级/二级预防与骨痛记录口径'],
          ['NCCN', 'Hematopoietic Growth Factors & Prevention and Treatment of Cancer-Related Infections', '官方指南目录', { nolink: true, text: '官方入口需注册', note: 'NCCN 指南需官网免费注册登录后获取 PDF 原件' }, '参考门急诊与住院抗感染随访结构（不在台内替代临床判断）'],
          ['NCI CTCAE', 'Common Terminology Criteria for Adverse Events', 'v5.0', { url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_5x7.pdf', kind: 'pdf', text: '官方 PDF 原件 ↗' }, '中性粒细胞减少、发热、口腔黏膜炎与骨痛等客观事件对照']
        ]
      },
      sources: [
        {
          org: 'NCCN',
          doc: 'Prevention and Treatment of Cancer-Related Infections / Hematopoietic Growth Factors',
          version: '官方入口',
          entry: true,
          url: 'https://www.nccn.org/guidelines/category_3',
          note: 'NCCN 支持治疗指南官方目录入口（需注册）'
        },
        {
          org: 'NCI CTCAE',
          doc: 'CTCAE v5.0 Quick Reference',
          version: 'v5.0',
          original: true,
          kind: 'pdf',
          url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_5x7.pdf',
          note: '公开 PDF 原件'
        }
      ]
    },
    {
      id: 'landscape',
      title: '3. 目前治疗全景概要',
      ordering: {
        mode: 'source-order',
        sourceUrl: 'https://ascopubs.org/doi/10.1200/JCO.2015.62.3488',
        rationale: '严格按照 ASCO / IDSA 指南急性期处置与二级预防时间轴呈现：急诊 1 小时经验性广谱抗菌窗、血培养与感染灶评估、抗菌阶梯调整与降阶梯、以及短效/长效 G-CSF 预防，不作个体排序推荐。'
      },
      intro: 'FN 的临床管理分为「急性期急诊抗感染抢救」与「后续化疗周期 G-CSF 预防」两大阶段，核心目标是降低脓毒症休克风险并保障后续抗肿瘤治疗按期足量推进。',
      points: [
        '经验性广谱静脉抗菌治疗（<60min 黄金窗）：急诊接诊并采完双套血培养（外周+中心静脉导管）后，立即静脉给予覆盖铜绿假单胞菌的广谱 β-内酰胺类单药（如头孢吡肟、哌拉西林-他唑巴坦或美罗培南/亚胺培南）；存在导管感染、耐药菌定植或血流动力学不稳定等指征时，由医生评估是否联合万古霉素等覆盖革兰阳性菌药物。',
        '持续发热再评估与抗感染阶梯：经验性治疗 48–72 小时仍持续发热或指标恶化时，需结合 PCT、CRP、乳酸、影像学及培养药敏结果由主诊团队评估升阶梯或加用抗真菌治疗；体温稳定、ANC 回升且培养阴性后按规范降阶梯或停药。',
        'G-CSF 升白支持与二级预防：既往发生过 FN 的患者在后续化疗周期通常由肿瘤内科评估使用短效重组人 G-CSF（非格司亭等）或长效聚乙二醇化 G-CSF（如硫培非格司亭/PEG-rhG-CSF 化疗结束后 24–72 小时皮下注射），同步监测骨痛与白细胞波动。',
        '以上仅为公开指南中的常见临床路径，不代表任何一项适合你；具体抗菌方案与 G-CSF 用法需要问你的医生。'
      ],
      sources: [
        {
          org: 'ASCO',
          doc: 'Recommendations for the Use of WBC Growth Factors: ASCO Clinical Practice Guideline Update',
          version: 'JCO 2015',
          original: true,
          kind: 'fulltext',
          url: 'https://ascopubs.org/doi/10.1200/JCO.2015.62.3488',
          note: 'ASCO G-CSF 预防与治疗临床实践指南'
        }
      ]
    },
    {
      id: 'trend',
      title: '4. 发展趋势',
      intro: '近年来围绕粒缺伴发热的临床研究主要聚焦于门急诊快速识别流程、精准风险分层工具验证、新型长效升白制剂以及耐药菌快速分子检测。',
      points: [
        '长效 G-CSF 制剂与给药便利性研究：包括新一代 Fc 融合长效 G-CSF（如 Eflapegrastim）及不同化疗方案后固定时间窗皮下给药方案的真实世界随访数据持续积累。',
        '门急诊快速分诊与生物标志物探索：降钙素原（PCT）动态变化联合临床要素用于辅助鉴别菌血症与评估抗菌疗程的观察性及干预性研究在多中心开展。',
        '低危 FN 门诊口服序贯管理探索：在严格筛选并具备 24 小时可及急诊绿色通道的前提下，部分研究正在评估规范化的门诊随访与口服序贯方案的安全性边界。'
      ],
      sources: [
        {
          org: 'ClinicalTrials.gov',
          doc: 'Febrile Neutropenia Studies Registry',
          version: '2026-11-27',
          original: false,
          secondaryUrl: 'https://clinicaltrials.gov/search?cond=Febrile+Neutropenia',
          note: 'ClinicalTrials.gov 粒缺伴发热临床试验检索入口'
        }
      ]
    }
  ]
};
