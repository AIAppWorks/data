import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  'zh-CN': {
    translation: {
      // 步骤
      steps: {
        dataPrep: '数据准备',
        insight: '洞察',
        visualize: '可视化',
        marketing: '营销',
      },
      // 通用
      common: {
        send: '发送',
      },
      // 头部
      header: {
        appName: 'DataDeep',
        appNameHighlight: 'Insight',
        userIdTitle: '用户唯一标识',
      },
      // 洞察页
      insight: {
        sheetName: 'Sheet 名称：',
        sheetCount: 'Sheet 数量：',
        rowCount: '记录条数：',
        fieldCount: '字段数：',
        unnamedSheet: '未命名表',
        selectFileFirst: '请选择一个文件后再查看洞察。',
        chatPlaceholder: '请输入你想了解的数据问题…',
        welcomeMessage: '你好，我是洞察助手，可以结合你当前的数据文件回答问题。',
        thinking: '思考中…',
      },
      // 登录
      login: {
        githubLogin: 'GitHub 登录',
        loggedIn: '已登录 GitHub',
        logout: '退出',
      },
    },
  },
  en: {
    translation: {
      steps: {
        dataPrep: 'Data Prep',
        insight: 'Insight',
        visualize: 'Visualize',
        marketing: 'Marketing',
      },
      common: {
        send: 'Send',
      },
      header: {
        appName: 'DataDeep',
        appNameHighlight: 'Insight',
        userIdTitle: 'User ID',
      },
      insight: {
        sheetName: 'Sheet name: ',
        sheetCount: 'Sheets: ',
        rowCount: 'Rows: ',
        fieldCount: 'Fields: ',
        unnamedSheet: 'Untitled',
        selectFileFirst: 'Please select a file to view insight.',
        chatPlaceholder: 'Ask a question about your data…',
        welcomeMessage: "Hi, I'm your insight assistant. I can answer questions about your current data file.",
        thinking: 'Thinking…',
      },
      login: {
        githubLogin: 'GitHub Login',
        loggedIn: 'Logged in with GitHub',
        logout: 'Log out',
      },
    },
  },
};

const savedLang = typeof localStorage !== 'undefined' && localStorage.getItem('locale');
const defaultLng = savedLang || (navigator.language && navigator.language.startsWith('zh') ? 'zh-CN' : 'en');

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: defaultLng,
    fallbackLng: 'zh-CN',
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
