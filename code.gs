/**
 * 1. 웹 앱 접속 및 PWA 파일(manifest.json, sw.js) 라우팅 처리
 */
function doGet(e) {
  const page = e.parameter.page;

  if (page === 'manifest') {
    const manifestContent = HtmlService.createHtmlOutputFromFile('manifest.json').getContent();
    return ContentService.createTextOutput(manifestContent)
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (page === 'sw') {
    const swContent = HtmlService.createHtmlOutputFromFile('sw.js').getContent();
    return ContentService.createTextOutput(swContent)
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('맞춤형 수준별 진단 & 튜터 웹 앱')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

/**
 * 2. 초기 앱 로드 시 서버 저장소(PropertiesService)에서 즉시 데이터 반환 (0.1초 이내)
 */
function getInitialAppData() {
  const props = PropertiesService.getScriptProperties();
  
  const subject = props.getProperty('APP_SUBJECT') || '고1 통합사회';
  const savedPwd = props.getProperty('APP_TEACHER_PWD') || '';
  const hasPassword = savedPwd.trim() !== '';
  
  let questions = [];
  const rawQuestions = props.getProperty('APP_QUESTIONS');
  if (rawQuestions) {
    try {
      questions = JSON.parse(rawQuestions);
    } catch (e) {
      questions = getDefaultQuestionsData();
    }
  } else {
    questions = getDefaultQuestionsData();
    props.setProperty('APP_QUESTIONS', JSON.stringify(questions));
  }

  return {
    subject: subject,
    hasPassword: hasPassword,
    questions: questions
  };
}

/**
 * 3. 교사용 비밀번호 설정 / 검증 / 변경 (즉시 반영)
 */
function setTeacherPasswordOnServer(newPwd) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('APP_TEACHER_PWD', String(newPwd));
  return true;
}

function verifyTeacherPasswordOnServer(inputPwd) {
  const props = PropertiesService.getScriptProperties();
  const savedPwd = props.getProperty('APP_TEACHER_PWD') || '';
  return savedPwd === String(inputPwd);
}

/**
 * 4. 과목명 저장 및 문항 목록 전체 업데이트
 */
function saveSubjectOnServer(newSubject) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('APP_SUBJECT', String(newSubject));
  return true;
}

function saveAllQuestionsOnServer(questionsArray) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('APP_QUESTIONS', JSON.stringify(questionsArray));
  return true;
}

function resetDefaultQuestionsOnServer() {
  const props = PropertiesService.getScriptProperties();
  const defaults = getDefaultQuestionsData();
  props.setProperty('APP_SUBJECT', '고1 통합사회');
  props.setProperty('APP_QUESTIONS', JSON.stringify(defaults));
  return { subject: '고1 통합사회', questions: defaults };
}

/**
 * 5. 학생 진단 평가 결과 저장 및 조회 (LockService로 동시 제출 충돌 방지)
 */
function saveStudentRecordOnServer(record) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000); // 여러 학생이 동시에 제출해도 데이터가 덮어씌워지지 않도록 보호
  try {
    const props = PropertiesService.getScriptProperties();
    const rawRecords = props.getProperty('APP_RECORDS');
    const records = rawRecords ? JSON.parse(rawRecords) : [];
    records.push(record);
    props.setProperty('APP_RECORDS', JSON.stringify(records));
    return true;
  } finally {
    lock.releaseLock();
  }
}

function getAllStudentRecordsFromServer() {
  const props = PropertiesService.getScriptProperties();
  const rawRecords = props.getProperty('APP_RECORDS');
  if (!rawRecords) return [];
  try {
    return JSON.parse(rawRecords);
  } catch (e) {
    return [];
  }
}

function clearAllStudentRecordsOnServer() {
  const props = PropertiesService.getScriptProperties();
  props.deleteProperty('APP_RECORDS');
  return true;
}

/**
 * 6. 기본 샘플 문항 데이터 (초기 세팅용)
 */
function getDefaultQuestionsData() {
  return [
    {
      id: "q_default_1",
      chapter: "자산 관리와 금융",
      question: "자산 관리의 3대 요소인 안전성, 수익성, 유동성에 대한 설명으로 가장 옳은 것은?",
      options: [
        "① 주식은 예금에 비해 원금 손실 위험이 낮아 안전성이 매우 높다.",
        "② 유동성은 자산을 필요할 때 손쉽게 현금으로 전환할 수 있는 정도를 말한다.",
        "③ 일반적으로 안전성이 높은 금융 상품일수록 수익성도 함께 높아진다.",
        "④ 부동산은 현금화가 매우 빠르기 때문에 유동성이 가장 높은 자산이다."
      ],
      correct: "2",
      feedbacks: {
        "1": "[기초] 주식과 예금의 원금 손실 위험(안전성) 기초 개념 미숙지",
        "2": "",
        "3": "[오개념] 안전성과 수익성이 비례한다는 오개념 보유 (실제로는 상충 관계)",
        "4": "[오개념] 부동산의 현금화 속도(유동성)를 높다고 착각하는 오개념"
      },
      tutorKeywords: ["자산", "안전성", "수익성", "유동성", "부동산", "주식", "예금"],
      tutorReply: "자산 관리에서는 <strong>안전성과 수익성이 일반적으로 반비례(상충)</strong>합니다. 또한 부동산은 매매에 시간이 오래 걸리므로 <strong>유동성(현금화 용이성)이 낮고</strong>, 예금이나 현금이 유동성이 높습니다."
    },
    {
      id: "q_default_2",
      chapter: "인권 보장과 헌법",
      question: "우리나라 헌법 제37조 제2항에 따른 기본권 제한의 원리와 한계에 대한 설명으로 옳은 것은?",
      options: [
        "① 국가안전보장을 위해서라면 대통령의 명령만으로 자유와 권리를 무제한 제한할 수 있다.",
        "② 공공복리를 위해 필요한 경우 국회가 제정한 법률로써 기본권의 본질적인 내용까지 침해할 수 있다.",
        "③ 질서유지를 위해 필요한 경우에 한하여 법률로써 제한할 수 있으나, 자유와 권리의 본질적인 내용은 침해할 수 없다.",
        "④ 헌법에 열거되지 아니한 자유와 권리는 국가안전보장을 위해 언제든 박탈할 수 있다."
      ],
      correct: "3",
      feedbacks: {
        "1": "[기초] 기본권 제한의 형식적 요건('법률'에 의한 제한) 기초 미숙지",
        "2": "[오개념] 공공복리를 위해서는 '본질적 내용'까지 침해할 수 있다는 심각한 오개념",
        "3": "",
        "4": "[오개념] 헌법에 열거되지 않은 권리는 경시되어도 된다는 오개념 (헌법 제37조 1항 위배)"
      },
      tutorKeywords: ["자유", "권리", "기본권", "본질", "헌법", "법률"],
      tutorReply: "헌법 제37조 제2항에 따라 기본권은 국가안전보장·질서유지·공공복리를 위해 <strong>국회가 제정한 법률</strong>로만 제한할 수 있으며, 설령 제한하더라도 <strong>자유와 권리의 본질적인 내용</strong>은 절대 침해할 수 없습니다."
    },
    {
      id: "q_default_3",
      chapter: "자본주의와 경제",
      question: "시장 실패의 원인 중 하나인 '외부 불경제(부정적 외부 효과)'에 해당하는 사례와 해결 방안으로 옳은 것은?",
      options: [
        "① 기업이 신기술을 개발해 사회 전체에 이익을 주었으므로 정부가 세금을 무겁게 부과한다.",
        "② 공장이 폐수를 무단 방류해 주변 주민에게 피해를 주었으나 대가를 치르지 않으므로 환경세를 부과한다.",
        "③ 과수원 옆 양봉업자가 꿀을 더 많이 생산하게 되었으므로 과수원 주인에게 벌금을 부과한다.",
        "④ 독과점 기업이 가격을 담합하여 소비자가 피해를 입는 현상으로 보조금을 지급해 생산을 늘린다."
      ],
      correct: "2",
      feedbacks: {
        "1": "[오개념] 긍정적 외부 효과(외부 경제)와 부정적 외부 효과의 정부 개입 방향 혼동",
        "2": "",
        "3": "[오개념] 외부 경제 사례(양봉업자와 과수원)를 외부 불경제로 잘못 해석",
        "4": "[기초] 시장 실패의 유형(독과점 vs 외부 효과) 구분 기초 부족"
      },
      tutorKeywords: ["외부", "불경제", "양봉", "과수원", "환경세", "시장 실패"],
      tutorReply: "<strong>외부 불경제(부정적 외부 효과)</strong>는 폐수 방류처럼 타인에게 피해를 주면서도 대가를 치르지 않는 현상으로, 세금(환경세) 부과로 해결합니다. 반면 양봉업자와 과수원 사례는 서로 이익을 주는 <strong>외부 경제</strong>이므로 보조금 지급 대상입니다!"
    }
  ];
}
