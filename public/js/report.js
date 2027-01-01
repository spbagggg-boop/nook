/* Nook SKY5 · 무료 궁합 리포트 (연인 · 친구 · 파트너 · 가족)
 * 두 사람의 공개 표식(일간 0~9 · 일지 0~11)만으로 saju.js 의 실제 관계(천간합·상생·일지 육합/충/원진/파/형)를 근거로 글을 만든다.
 * 생년월일 원본은 여기서도 쓰지 않는다. 결제 잠금 없음.
 */
(function (global) {
  'use strict';
  var S = global.Nook9Saju;

  var REL_ORDER = ['lover', 'friend', 'partner', 'family'];
  var REL_LABEL = { lover: '연인', friend: '친구', partner: '파트너', family: '가족' };
  var TAG = { hap: '영혼의 단짝', gensMe: '귀인', meGens: '시너지', same: '닮은꼴', meConq: '엇갈림', conqMe: '지침 주의' };
  var BASIS = S.ILGAN_BASIS;

  var HEADS = {
    lover: ['가까워지는 순간', '오래 곁에 두려면', '부딪히는 지점', '오늘 건넬 한마디'],
    friend: ['어울리는 이유', '같이 하면 잘 풀리는 일', '서운해지는 순간', '오늘 건넬 한마디'],
    partner: ['손이 맞는 이유', '역할을 나누는 법', '틀어지는 순간', '오늘 건넬 한마디'],
    family: ['편안한 이유', '집 안에서의 모습', '말이 상하는 순간', '오늘 건넬 한마디']
  };

  var PULL = {
    lover: {
      hap: '{you}는 {me}와 일간이 천간합으로 맞물린다. 첫눈에 반하는 식은 아니어도 옆에 있으면 말이 편하게 통해서, 오래 알던 사람처럼 느껴진다. 서로의 표정을 읽는 속도가 비슷하다.',
      gensMe: '{you}는 {me}에게 힘을 보태 주는 일간이다. 지쳐 있을 때 먼저 눈치채고 다가와 주는 사람이라 곁에 두면 마음이 놓인다. 내가 말을 꺼내기 전에 분위기를 잘 알아챈다.',
      meGens: '{you}는 {me}가 아껴 주고 싶어지는 일간이다. 표현이 서툰 사람 같아도 챙겨 줄 때 표정이 밝아지는 모습이 보인다. 내가 먼저 다가갈수록 사이가 빠르게 가까워진다.',
      same: '{you}는 {me}와 같은 오행을 쓴 일간이다. 설명을 안 해도 통하는 편이라 처음부터 편하게 느껴지지만, 너무 닮아서 연인보다 단짝 친구처럼 느껴질 수 있다.',
      meConq: '{you}는 {me}가 이끌고 싶어지는 일간이다. 내가 다가가야 움직임이 생기고, 가만히 있으면 속을 잘 보여 주지 않는다. 내가 먼저 손을 내미는 편이 훨씬 빠르다.',
      conqMe: '{you}는 {me}를 누르는 기세의 일간이다. 첫인상부터 존재감이 또렷해서 눈이 가지만, 가까워질수록 내 속도를 맞추느라 지칠 수 있다.'
    },
    friend: {
      hap: '{you}와 {me}는 일간이 천간합으로 붙는다. 농담의 타이밍이 비슷해서 처음 만난 날에도 몇 시간이 훅 지나간다. 둘 중 한 명이 흔들리면 다른 한 명이 조용히 붙잡아 준다.',
      gensMe: '{you}는 {me}에게 힘을 보태 주는 일간이다. 내가 일이 막혀 있을 때 한 걸음 앞을 내다보는 한마디를 건네는 친구다. 오래 두고 볼수록 고마운 사람이 된다.',
      meGens: '{you}는 {me}가 아껴 주고 싶어지는 일간이다. 내가 등을 밀어 주면 상대의 재주가 밖으로 드러나고, 같이 뭔가를 만들 때 손이 잘 맞는다.',
      same: '{you}는 {me}와 같은 오행을 쓴 일간이다. 말을 반쯤만 해도 알아듣는 사이다. 다만 둘 다 고집이 세서 한 번 틀어지면 먼저 연락하기가 망설여진다.',
      meConq: '{you}는 {me}가 이끌어야 편한 일간이다. 놀 때도 계획을 짜는 사람이 나이고, 상대는 따라오면서 디테일을 채운다. 같이 있으면 자극이 돼서 성장한다.',
      conqMe: '{you}는 {me}를 누르는 기세의 일간이다. 배울 점이 많아 처음엔 멋져 보이지만, 오래 붙어 있으면 내 페이스가 자꾸 꺾인다.'
    },
    partner: {
      hap: '{you}와 {me}는 일간이 천간합으로 맞물린다. 역할을 나눌 때 누가 무엇을 맡아도 서로 부족한 곳을 자연스럽게 채운다. 일을 시작하기 전에 방향을 맞추는 대화가 잘 통한다.',
      gensMe: '{you}는 {me}에게 힘을 보태 주는 일간이다. 내가 지쳐 쓰러지기 직전에 먼저 손을 내미는 동업자다. 곁에 있으면 내가 놓치는 것을 잘 챙긴다.',
      meGens: '{you}는 {me}가 키워 주고 싶어지는 일간이다. 내가 길을 열어 주면 상대의 재주가 밖으로 드러난다. 손이 많이 가는 대신 성과물이 쌓이는 것이 눈에 보인다.',
      same: '{you}는 {me}와 같은 오행을 쓴 일간이다. 일하는 속도와 기준이 비슷해서 같이 굴러가기 편하다. 다만 둘 다 같은 방식만 고집하면 다른 시각이 빠진다.',
      meConq: '{you}는 {me}가 이끌어야 편한 일간이다. 방향을 정하는 사람이 나이고, 상대는 맡은 일을 묵묵히 해낸다. 주도권을 두고 팽팽해지지 않게 역할을 글로 남겨 두면 좋다.',
      conqMe: '{you}는 {me}를 누르는 기세의 일간이다. 배울 점이 많지만 오래 같이 일하면 내 의견이 자꾸 눌린다. 정할 권한의 한계를 미리 정해 두면 오래 갈 수 있다.'
    },
    family: {
      hap: '{you}와 {me}는 일간이 천간합으로 붙는다. 함께 있는 시간이 길지 않아도 마음이 통해서, 멀리 있어도 안부를 자주 주고받는다.',
      gensMe: '{you}는 {me}에게 힘을 보태 주는 일간이다. 내가 어려울 때 말없이 챙겨 주고, 선택을 앞두고 한마디를 건네는 사람이다.',
      meGens: '{you}는 {me}가 아껴 주고 싶어지는 일간이다. 내가 여러 가지를 챙겨 줄 때 비로소 표정이 편해진다.',
      same: '{you}는 {me}와 같은 오행을 쓴 일간이다. 설명을 안 해도 집 안의 분위기를 함께 읽지만, 둘 다 고집이 세서 사소한 것으로 오래 토라질 수 있다.',
      meConq: '{you}는 {me}가 이끌어야 편한 일간이다. 내가 먼저 손을 내밀어야 대화가 시작되고, 가만히 있으면 서로 눈치만 본다.',
      conqMe: '{you}는 {me}를 누르는 기세의 일간이다. 배울 점이 많지만 오래 부대끼면 맞추느라 지친다. 적당히 거리를 두고 만나는 편이 오래 간다.'
    }
  };

  var BOND = {
    lover: {
      hap: '둘이 함께 있으면 돈도 같이 모인다. 다만 너무 가까워져 서로 노력하기를 멈추면 금세 시들해진다. 한 달에 한 번은 둘만의 새로운 것을 해 보는 것이 좋다.',
      gensMe: '내가 지칠 때 먼저 연락이 온다. 오래 가는 관계를 만들려면 고마움을 말로 표현해 주는 것이 좋다. 받기만 하고 당연하게 여기면 상대가 조용히 지친다.',
      meGens: '같이 뭔가를 만들 때 손이 잘 맞는다. 다만 내가 주기만 하는 관계가 길어지면 어느 날 갑자기 지친다. 받아 주는 연습도 필요하다.',
      same: '설명을 안 해도 통해서 편하다. 한 사람이 먼저 접으면 관계가 오래 간다. 둘 다 고집을 꺾지 않으려 하니 싸움의 규칙을 정해 두면 좋다.',
      meConq: '자극이 돼서 성장에 힘이 된다. 한 발 물러서는 연습을 하면 의외로 오래 간다. 내가 이끌되 재촉하지 않는 것이 좋다.',
      conqMe: '배울 점이 많지만 오래 곁에 두면 맞추느라 지친다. 적당히 거리를 두고 만나는 것이 오히려 오래 간다. 내 생활의 리듬을 잃지 않도록 조심할 것.'
    },
    friend: {
      hap: '같이 있으면 시간이 빨리 간다. 약속을 자주 잡고 서로의 기념일을 챙겨 주면 오래 간다. 둘 다 기분이 가라앉은 날엔 먼저 말을 꺼내는 사람이 이긴다.',
      gensMe: '내가 고민을 꺼내면 사례를 들어 조언을 잘해 준다. 고마울 때 바로 말해 두면 그 마음이 오래 남는다.',
      meGens: '같이 뭔가를 만들 때 손이 잘 맞는다. 내가 먼저 기회를 소개해 주면 상대가 크게 성장한다. 주는 데서 멈추지 말고 함께 성과를 나누면 더 오래 간다.',
      same: '같은 관심사로 자주 모인다. 서로의 다른 점을 인정하면 다툼이 줄어든다. 오래된 이야기만 반복하지 말고 새 경험을 같이 만들면 관계가 깊어진다.',
      meConq: '내가 계획을 짜고 상대가 따라오는 구도가 편하다. 상대의 의견도 반드시 한 번 더 물어보는 습관을 들이면 관계가 깊어진다.',
      conqMe: '상대에게서 배울 점이 많다. 다만 내 페이스를 잃지 않도록 돕고 싶은 일과 미룰 일을 갈라 두는 것이 좋다. 가끔 거리를 두는 만남이 오래 간다.'
    },
    partner: {
      hap: '함께 계획을 세우면 빈틈이 적다. 일이 잘 풀릴 때 서로에게 공을 돌리면 팀이 오래 간다. 돈이 오가는 부분은 처음부터 분명히 적어 두는 것이 좋다.',
      gensMe: '내가 막혔을 때 상대가 길을 보여 준다. 중요한 선택을 앞두고 반드시 상대의 의견을 구하면 실수가 줄어든다. 고마움을 드러내면 오래 간다.',
      meGens: '내가 투자한 만큼 상대가 성과로 보여 준다. 다만 내가 다 떠안지 않도록 역할과 몫을 처음부터 나눠 적어 두는 것이 좋다.',
      same: '같은 방식으로 일해서 호흡이 편하다. 그러나 둘 다 같은 실수를 반복할 수 있으니 제3자의 의견을 주기적으로 구하는 것이 좋다.',
      meConq: '내가 방향을 정하고 상대가 실행한다. 상대의 의견을 무시하면 어느 순간 수동적으로 변한다. 정하기 전에 반드시 한 번 더 물어보면 오래 간다.',
      conqMe: '배울 점이 많지만 주도권을 빼앗기지 않도록 조심해야 한다. 권한과 역할을 글로 남겨 두면 오래 간다. 중요한 선택은 반드시 내 손으로 확인할 것.'
    },
    family: {
      hap: '명절이나 생일에 서로의 빈 곳을 잘 채운다. 고마움을 표현하면 집 안의 분위기가 오래 편안하다.',
      gensMe: '내가 힘들 때 말없이 챙겨 준다. 그 마음을 자주 표현해 주면 관계가 더 깊어진다.',
      meGens: '내가 챙길수록 상대가 편안해진다. 다만 내가 다 해 주기 전에 상대가 스스로 할 수 있는 일은 남겨 두는 것이 좋다.',
      same: '설명을 안 해도 서로를 안다. 고집을 부리기보다 다른 점을 인정하면 다툼이 줄어든다. 오래 묵은 이야기를 꺼낼 때는 짧게 말하는 것이 좋다.',
      meConq: '내가 먼저 연락하는 편이 낫다. 상대는 마음이 있어도 표현을 잘 못 하니 기다리기보다 먼저 물어보는 것이 좋다.',
      conqMe: '배울 점이 많지만 오래 붙어 있으면 지친다. 적당한 거리를 두고 만나는 것이 오래 간다. 집안일과 선택은 각자의 몫을 나눠 두면 좋다.'
    }
  };

  var FRIC = {
    lover: {
      hap: '천간합으로 잘 붙는 만큼 서로에게 너무 익숙해져 노력을 멈추는 순간이 온다. 일상이 반복되면 마음이 식기 쉬우니 작은 변화를 일부러 만들어야 한다.',
      gensMe: '상대가 나를 돕다 지치면 갑자기 연락이 뜸해진다. 그때까지 당연하게 여기고 있었다면 갈등이 크게 번진다.',
      meGens: '내가 챙겨 주는 만큼 상대가 따라와 줄 거라 기대하게 된다. 기대가 어긋날 때 서운함이 크게 부풀기 쉽다.',
      same: '둘 다 고집이 세서 한 번 틀어지면 끝까지 양보하지 않는다. 같은 말을 반복하기보다 한 번 멈추고 상대의 말을 다 듣는 것이 필요하다.',
      meConq: '내가 끌고 가는 속도가 빠르면 상대가 지쳐 마음을 닫는다. 정하기 전에 상대의 속도를 한 번 확인해야 한다.',
      conqMe: '상대의 속도에 자꾸 맞추다 지치고, 참았던 말이 한꺼번에 터진다. 지칠 때마다 조금씩 표현하는 편이 낫다.'
    },
    friend: {
      hap: '너무 가까워서 서로의 사생활을 가볍게 여기기 쉽다. 선을 넘는 농담을 주의해야 한다. 한 번 상처받은 말은 오래 남는다.',
      gensMe: '내가 조언을 구할 때만 찾는 사이가 되면 상대가 서운해진다. 받은 만큼 먼저 챙겨 주는 것이 필요하다.',
      meGens: '내가 도와주는 일이 반복되면 상대가 부담스러워한다. 스스로 해 볼 기회를 남겨 주는 것이 좋다.',
      same: '같은 고집을 둘 다 가지고 있어서 사소한 일로 서운함이 쌓인다. 둘 다 먼저 연락하지 않으면 몇 달이 훅 지나간다.',
      meConq: '내가 정한 계획대로만 움직이려 하면 상대가 재미없어한다. 상대가 고른 것을 한 번씩 따라가 주면 좋다.',
      conqMe: '상대의 페이스에 맞추다 보면 내 일정이 자꾸 밀린다. 도와줄 일과 미룰 일을 분명히 나눠 말해야 한다.'
    },
    partner: {
      hap: '둘 다 잘 아는 사이라 서로의 허점을 정확히 찌른다. 일이 어긋날 때 감정으로 번지지 않도록 사실만 적어 두고 이야기해야 한다.',
      gensMe: '상대가 나를 돕는 일이 반복되면 그 공을 작게 여기게 된다. 성과가 나왔을 때 누구의 공인지 분명히 밝혀야 한다.',
      meGens: '내가 길을 열어 줬다고 상대에게 무리한 요구를 하게 된다. 상대의 속도와 한계를 존중해야 한다.',
      same: '둘 다 같은 방식만 고집하면 다른 의견이 들어올 틈이 없다. 중요한 선택 전에 제3자의 의견을 구하는 것이 좋다.',
      meConq: '내가 혼자 정하면 상대가 책임을 회피하게 된다. 권한을 나누고 성과도 함께 나눠야 한다.',
      conqMe: '상대가 주도권을 쥐면 내 의견은 뒷전이 된다. 정할 권한의 한계를 미리 정해 두지 않으면 서운함이 쌓인다.'
    },
    family: {
      hap: '가까운 사이라 말이 짧아지고, 그 짧은 말이 서운함으로 남는다. 고마운 일도 소리 내어 말해야 전해진다.',
      gensMe: '받는 것이 익숙해지면 고마움을 잊는다. 먼저 안부를 묻고 고마움을 표현하는 것이 필요하다.',
      meGens: '내가 챙겨 주는 일이 당연해지면 어느 날 갑자기 지친다. 내가 감당할 수 있는 만큼만 챙기고 나머지는 맡겨야 한다.',
      same: '서로 너무 닮아서 고집이 부딪히면 끝이 없다. 오래된 이야기를 꺼내기 전에 한 번 쉬는 것이 좋다.',
      meConq: '내가 이끌려 하면 상대가 말을 줄이고 피한다. 상대의 의견을 먼저 들어 주는 편이 낫다.',
      conqMe: '상대의 말에 맞추다 보면 내 이야기를 못 한다. 내 생각을 짧게라도 말해 두는 연습이 필요하다.'
    }
  };

  var LINE = {
    lover: {
      hap: '오늘은 “네가 있어서 오늘 하루가 편했어”라고 한마디 건네 보자. 말로 표현할 때 이 관계가 더 깊어진다.',
      gensMe: '오늘은 “요즘 고마운 일이 있어”라고 먼저 말을 꺼내 보자. 받은 마음을 알아주는 한마디가 상대에게 큰 힘이 된다.',
      meGens: '오늘은 “너 오늘 뭐 하고 싶어?”라고 물어보자. 내가 정해 주기보다 상대의 바람을 먼저 들어 주는 것이 좋다.',
      same: '오늘은 “같이 별것 아닌 거라도 해 볼래?”라고 말해 보자. 익숙함을 깨는 제안이 관계를 새롭게 만든다.',
      meConq: '오늘은 “너는 어떻게 생각해?”라고 한 번 더 물어보자. 정하기 전에 상대의 말을 들어 주는 것이 좋다.',
      conqMe: '오늘은 “오늘은 내가 정하고 싶어”라고 조심스럽게 말해 보자. 내 속도를 지키는 연습이 필요하다.'
    },
    friend: {
      hap: '오늘은 “그때 이야기 다시 해 줄래?”라고 먼저 말을 꺼내 보자. 오래된 기억을 꺼내면 사이가 가까워진다.',
      gensMe: '오늘은 “고마웠어, 그때 네가 해 준 말”이라고 표현해 보자. 받은 도움을 알아주는 말이 오래 남는다.',
      meGens: '오늘은 “너 이거 해 보고 싶지 않아?”라고 물어보자. 상대의 재주를 꺼내 주는 말이 필요하다.',
      same: '오늘은 “우리 새로운 거 하나 같이 해 볼까?”라고 말해 보자. 같은 것만 반복하지 않도록 새 경험을 만들면 좋다.',
      meConq: '오늘은 “이번엔 네가 골라 봐”라고 말해 보자. 상대에게도 고를 기회를 주는 것이 좋다.',
      conqMe: '오늘은 “오늘은 내가 이거 하고 싶어”라고 말해 보자. 내 일정을 지키는 연습이 필요하다.'
    },
    partner: {
      hap: '오늘은 “이 일은 네가 맡는 게 맞아”라고 분명히 말해 보자. 역할을 나누면 오해가 줄어든다.',
      gensMe: '오늘은 “이번 선택은 네 의견을 먼저 들을게”라고 말해 보자. 상대의 의견이 큰 실수를 막아 준다.',
      meGens: '오늘은 “너는 이걸 더 하고 싶어?”라고 물어보자. 내가 정해 주기보다 상대가 원하는 몫을 먼저 들어 주는 것이 좋다.',
      same: '오늘은 “다른 사람 의견도 한번 들어 볼까?”라고 제안해 보자. 같은 시각만 고집하지 않으면 좋다.',
      meConq: '오늘은 “네 생각은 어땠어?”라고 꼭 물어보자. 나의 생각을 확인하는 말이 필요하다.',
      conqMe: '오늘은 “이번 건은 내가 최종으로 정할게”라고 말해 보자. 정할 권한의 한계를 분명히 해 두는 것이 좋다.'
    },
    family: {
      hap: '오늘은 “생각보다 네가 챙겨 준 게 많았어”라고 말해 보자. 고마움을 말로 전하면 집 안이 편안해진다.',
      gensMe: '오늘은 “항상 챙겨 줘서 고마워”라고 말해 보자. 받은 마음을 표현하면 관계가 더 깊어진다.',
      meGens: '오늘은 “이번엔 내가 도와줄게”라고 말해 보자. 내가 먼저 손을 내미는 것이 좋다.',
      same: '오늘은 “그때 그 일은 이렇게 생각했어”라고 차분히 말해 보자. 오래 묵은 서운함을 짧게 털어 놓는 것이 좋다.',
      meConq: '오늘은 “오늘은 내가 먼저 연락했지?”라고 가볍게 웃어 보자. 먼저 다가가는 사람이 편할 때가 많다.',
      conqMe: '오늘은 “이번 건은 내가 정하고 싶어”라고 말해 보자. 내 이야기를 짧게라도 꺼내는 연습이 필요하다.'
    }
  };

  // 일지 관계 (saju.js branchRel) 한 줄 · 관계 탭마다 말투를 살짝 바꾼다
  var BRANCH = {
    '육합': {
      lover: '일지 {mb}와 {yb}가 육합으로 붙어서 서로의 생활 리듬이 잘 맞는다.',
      friend: '일지 {mb}와 {yb}가 육합이라 함께 시간을 보내는 것이 즐겁다.',
      partner: '일지 {mb}와 {yb}가 육합이라 호흡이 맞고 역할 분담이 수월하다.',
      family: '일지 {mb}와 {yb}가 육합이라 집 안에서 함께 있는 시간이 편안하다.'
    },
    '충': {
      lover: '일지 {mb}와 {yb}는 충이라 생활 리듬이 정반대다. 작은 약속 문제로 자주 부딪힌다.',
      friend: '일지 {mb}와 {yb}는 충이라 취향과 생활 방식이 정반대다. 의견이 갈릴 때는 한 박자 쉬어야 한다.',
      partner: '일지 {mb}와 {yb}는 충이라 일하는 방식이 정반대다. 일정이 어긋나지 않게 자주 확인해야 한다.',
      family: '일지 {mb}와 {yb}는 충이라 집 안의 규칙을 두고 자주 부딪힌다. 말이 날카로워지기 전에 멈춰야 한다.'
    },
    '원진': {
      lover: '일지 {mb}와 {yb}가 원진이라 작은 오해가 깊게 쌓이기 쉽다. 감정이 상했을 때 바로 풀지 않으면 오래 남는다.',
      friend: '일지 {mb}와 {yb}가 원진이라 말이 살짝 어긋나면 서운함이 오래 남는다.',
      partner: '일지 {mb}와 {yb}가 원진이라 지시가 오해로 이어지기 쉽다. 말은 짧게, 확인은 분명하게 해야 한다.',
      family: '일지 {mb}와 {yb}가 원진이라 어린 시절의 서운함이 다시 꺼내지기 쉽다.'
    },
    '파': {
      lover: '일지 {mb}와 {yb}가 파라서 사소한 약속이 자주 어긋난다. 기대를 작게 잡으면 서운함이 줄어든다.',
      friend: '일지 {mb}와 {yb}가 파라서 함께 잡은 약속이 자주 틀어진다. 유연하게 다시 잡는 것이 좋다.',
      partner: '일지 {mb}와 {yb}가 파라서 일정이 자주 틀어진다. 여유 시간을 넉넉히 두고 계획해야 한다.',
      family: '일지 {mb}와 {yb}가 파라서 집안일을 두고 약속이 자주 어긋난다.'
    },
    '반합': {
      lover: '일지 {mb}와 {yb}가 같은 삼합 무리에 들어 반합을 이룬다. 함께 있을 때 은근히 호흡이 맞는다.',
      friend: '일지 {mb}와 {yb}가 같은 삼합 무리라 반합이 된다. 같이 무언가를 시작하면 리듬이 잘 맞는다.',
      partner: '일지 {mb}와 {yb}가 같은 삼합 무리라 반합이 된다. 일을 나눠도 리듬이 끊기지 않는다.',
      family: '일지 {mb}와 {yb}가 같은 삼합 무리라 반합이 된다. 집 안에서 서로의 생활 리듬이 은근히 맞는다.'
    },
    '형': {
      lover: '일지 {mb}와 {yb}가 형이라 서로의 고집이 둘 다 세다. 한 번 정한 것을 굽히지 않으려다 지친다.',
      friend: '일지 {mb}와 {yb}가 형이라 서로 고집을 굽히지 않는다. 하나는 양보하는 규칙이 필요하다.',
      partner: '일지 {mb}와 {yb}가 형이라 일 처리 기준이 달라 틀어진다. 기준을 글로 맞춰 두는 것이 좋다.',
      family: '일지 {mb}와 {yb}가 형이라 서로의 방식을 고집하다 다툰다.'
    }
  };
  var BR_NONE = {
    same: '일지가 같아서 생활 방식이 닮았다. 서로의 다름을 알려 주는 말이 필요하다.',
    gen: '내 일지가 상대 일지를 이어 주고 있어서, 내가 먼저 챙겨 줄 때 관계가 편해진다.',
    genMe: '상대 일지가 내 일지를 이어 주고 있어서, 상대가 먼저 챙겨 줄 때 편해진다.',
    conq: '내 일지가 상대 일지를 누르는 관계라 내가 앞서 나가기 쉽다. 양보하는 말이 필요하다.',
    conqMe: '상대 일지가 내 일지를 누르는 관계라 내가 맞추는 일이 잦다. 할 말은 짧게라도 해 두는 것이 좋다.'
  };

  var LEADS = [
    [85, '타고난 글자부터 잘 붙는 조합이다.'],
    [70, '무난하게 잘 어울리는 조합이다.'],
    [0, '서로 다른 점이 많은 조합이라, 맞춰 가는 만큼 깊어진다.']
  ];

  function branchKey(meDb, themDb) {
    var brs = (S.iljuBranch ? S.iljuBranch(meDb, themDb) : S.branchRel(meDb, themDb)) || [];
    if (brs.length) return { key: brs[0], brs: brs };
    var e1 = S.BRANCH_ELEM[meDb], e2 = S.BRANCH_ELEM[themDb];
    var k;
    if (e1 === e2) k = 'same';
    else if (S.ELEM_GEN[e1] === e2) k = 'gen';
    else if (S.ELEM_GEN[e2] === e1) k = 'genMe';
    else if (S.ELEM_CONQ[e1] === e2) k = 'conq';
    else k = 'conqMe';
    return { key: k, brs: [k] };
  }

  function scoreOf(relId, rel, themStem, brs) {
    var base = S.ILGAN_SCORE[rel] + (themStem % 3);
    var w = { lover: [1, 1], friend: [1.05, .8], partner: [.9, 1.05], family: [.95, 1] }[relId];
    var s = 70 + (base - 70) * w[0];
    if (brs.indexOf('육합') >= 0) s += 6 * w[1];
    if (brs.indexOf('반합') >= 0) s += 4 * w[1];
    if (brs.indexOf('충') >= 0) s -= 8 * w[1];
    if (brs.indexOf('원진') >= 0) s -= 5 * w[1];
    if (brs.indexOf('파') >= 0) s -= 4 * w[1];
    if (brs.indexOf('형') >= 0) s -= 3 * w[1];
    if (brs.indexOf('gen') >= 0 || brs.indexOf('genMe') >= 0) s += 2;
    return Math.max(35, Math.min(99, Math.round(s)));
  }

  function hasBat(w) {
    var str = String(w).replace(/[^가-힣]/g, '');
    if (!str) return false;
    var c = str.charCodeAt(str.length - 1) - 0xAC00;
    return (c % 28) !== 0;
  }
  function fill(tpl, map) {
    var t = tpl;
    function j(w, bat, nobat) { return w + (hasBat(w) ? bat : nobat); }
    t = t.replace(/\{me\}는/g, j(map.me, '은', '는')).replace(/\{you\}는/g, j(map.you, '은', '는'));
    t = t.replace(/\{me\}가/g, j(map.me, '이', '가')).replace(/\{you\}가/g, j(map.you, '이', '가'));
    t = t.replace(/\{me\}를/g, j(map.me, '을', '를')).replace(/\{you\}를/g, j(map.you, '을', '를'));
    t = t.replace(/\{me\}와/g, j(map.me, '과', '와')).replace(/\{you\}와/g, j(map.you, '과', '와'));
    t = t.replace(/\{me\}/g, map.me).replace(/\{you\}/g, map.you);
    t = t.replace(/\{mb\}와/g, map.mb + (hasBat(map.mb) ? '과' : '와')).replace(/\{yb\}와/g, map.yb + (hasBat(map.yb) ? '과' : '와'));
    t = t.replace(/\{mb\}가/g, map.mb + (hasBat(map.mb) ? '이' : '가')).replace(/\{yb\}가/g, map.yb + (hasBat(map.yb) ? '이' : '가'));
    t = t.replace(/\{mb\}는/g, map.mb + (hasBat(map.mb) ? '은' : '는')).replace(/\{yb\}는/g, map.yb + (hasBat(map.yb) ? '은' : '는'));
    t = t.replace(/\{mb\}를/g, map.mb + (hasBat(map.mb) ? '을' : '를')).replace(/\{yb\}를/g, map.yb + (hasBat(map.yb) ? '을' : '를'));
    return t.replace(/\{mb\}/g, map.mb).replace(/\{yb\}/g, map.yb);
  }

  function build(me, them) {
    var rel = S.ilganRelation(me.ds, them.ds);
    var bk = branchKey(me.db, them.db);
    var ic = S.iljuCompat(me.ds, me.db, them.ds, them.db);
    var map = { me: me.name || '나', you: them.name || '상대', mb: S.BRANCH_KO[me.db], yb: S.BRANCH_KO[them.db] };
    var meHan = S.STEM_KO[me.ds] + '(' + S.STEM_HANJA[me.ds] + ')';
    var youHan = S.STEM_KO[them.ds] + '(' + S.STEM_HANJA[them.ds] + ')';
    var mbHan = S.BRANCH_KO[me.db] + '(' + S.BRANCH_HANJA[me.db] + ')';
    var ybHan = S.BRANCH_KO[them.db] + '(' + S.BRANCH_HANJA[them.db] + ')';
    var brKo = (BRANCH[bk.key] ? bk.key : BR_NONE[bk.key] ? bk.key : bk.key);
    var tabs = [];
    REL_ORDER.forEach(function (id) {
      var sc = scoreOf(id, rel, them.ds, bk.brs);
      var lead = LEADS.filter(function (x) { return sc >= x[0]; })[0][1];
      var brText = BRANCH[bk.key] ? BRANCH[bk.key][id] : BR_NONE[bk.key];
      var secs = [
        { h: HEADS[id][0], p: fill(PULL[id][rel], map) },
        { h: HEADS[id][1], p: fill(BOND[id][rel], map) },
        { h: HEADS[id][2], p: fill(FRIC[id][rel], map) + ' ' + fill(brText, map) },
        { h: HEADS[id][3], p: fill(LINE[id][rel], map) }
      ];
      tabs.push({
        id: id, label: REL_LABEL[id], score: sc, tag: TAG[rel], rel: rel, basis: BASIS[rel], basisFull: ic.basis,
        meHan: meHan, youHan: youHan, mbHan: mbHan, ybHan: ybHan, brKey: bk.key, brKo: brKo,
        lead: lead, sections: secs
      });
    });
    return {
      rel: rel, tag: TAG[rel], basis: BASIS[rel], basisFull: ic.basis, total: ic.total, tier: ic.tier,
      score: S.ILGAN_SCORE[rel] + (them.ds % 3),
      me: { name: map.me, ds: me.ds, db: me.db }, them: { name: map.you, ds: them.ds, db: them.db },
      tabs: tabs
    };
  }

  /* ---------- 화면 ---------- */
  var cur = null, curRel = 'lover';

  function renderTab() {
    var root = document.getElementById('wReport');
    if (!root || !cur) return;
    var t = null;
    for (var i = 0; i < cur.tabs.length; i++) if (cur.tabs[i].id === curRel) t = cur.tabs[i];
    if (!t) t = cur.tabs[0];
    var tabs = root.querySelector('.rp-tabs');
    if (tabs) {
      var bs = tabs.children;
      for (var k = 0; k < bs.length; k++) {
        var on = bs[k].getAttribute('data-rel') === t.id;
        bs[k].classList.toggle('on', on);
        bs[k].setAttribute('aria-selected', on ? 'true' : 'false');
      }
    }
    var body = root.querySelector('.rp-body');
    if (!body) return;
    var h = '<div class="rp-top"><span class="rp-score">' + t.score + '</span><span class="rp-unit">점</span><span class="rp-tag">' + t.tag + '</span></div>';
    h += '<p class="rp-basis"><em>' + t.basisFull + '</em>일간 ' + t.meHan + ' × ' + t.youHan + '<br>일지 ' + t.mbHan + ' × ' + t.ybHan + '</p>';
    h += '<p class="rp-lead">' + t.lead + '</p>';
    t.sections.forEach(function (s) {
      h += '<section class="rp-sec"><h3>' + s.h + '</h3><p>' + s.p + '</p></section>';
    });
    h += '<p class="rp-foot">두 사람의 일간과 일지로 본 무료 리포트</p>';
    body.innerHTML = h;
    body.scrollTop = 0;
    root.setAttribute('data-rel', t.id);
  }

  function open(me, them, relId) {
    cur = build(me, them);
    curRel = REL_LABEL[relId] ? relId : 'lover';
    var root = document.getElementById('wReport');
    if (!root) return;
    var h = '<div class="rp-card" role="document">'
      + '<header class="rp-head"><div class="rp-who"><span>' + cur.me.name + '</span><i>×</i><span>' + cur.them.name + '</span></div>'
      + '<button class="rp-close" type="button" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>'
      + '<nav class="rp-tabs" role="tablist" aria-label="관계">';
    cur.tabs.forEach(function (t) {
      h += '<button class="rp-tab" type="button" role="tab" data-rel="' + t.id + '">' + t.label + '</button>';
    });
    h += '</nav><div class="rp-body"></div></div>';
    root.innerHTML = h;
    root.classList.remove('hidden');
    renderTab();
    root.querySelector('.rp-close').addEventListener('click', close);
    root.querySelector('.rp-tabs').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.rp-tab') : null;
      if (!b) return;
      curRel = b.getAttribute('data-rel');
      renderTab();
    });
  }

  function close() {
    var root = document.getElementById('wReport');
    if (root) { root.classList.add('hidden'); root.innerHTML = ''; }
    cur = null;
  }

  function isOpen() {
    var root = document.getElementById('wReport');
    return !!(root && !root.classList.contains('hidden'));
  }

  global.NookReport = { build: build, open: open, close: close, isOpen: isOpen, REL_ORDER: REL_ORDER, REL_LABEL: REL_LABEL,
    debug: function () { return { open: isOpen(), rel: curRel, data: cur }; } };
})(typeof window !== 'undefined' ? window : globalThis);
