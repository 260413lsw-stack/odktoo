# ACS Smart Logistics Platform (GOA & Q-Learning AI Simulator)
> **메뚜기 최적화 알고리즘(GOA) 기반 관제 시스템과 Q-Learning 강화학습 AI 경로 플래너가 통합된 미래형 물류 로봇 시뮬레이션 플랫폼**

본 프로젝트는 고등학교 교과과정(기하, 미적분, 정보과학, 인공지능 수학)의 핵심 원리를 실질적으로 증명할 수 있도록 설계된 **물류 자동화 및 AI 경로 최적화 시뮬레이션 시스템**입니다. 

---

## 🌟 탭별 주요 기능 및 시뮬레이터 구성

### 1. ACS GOA 관제 시뮬레이터 (`index.html`)
* **개요**: 생체 모방 **메뚜기 최적화 알고리즘 (Grasshopper Optimization Algorithm, GOA)**을 다중 로봇 관제 시스템(ACS)의 충돌 회피 기법에 이식.
* **학습 포인트**: 
  * 목적지 방향의 **인력 벡터(Attraction - Blue)**와 로봇/장애물 간의 **반발력 벡터(Repulsion - Red)**의 합력을 통한 동적 회피 기동.
  * 고정된 최단경로(A*)만 고집하여 정체와 데드락(Deadlock)에 걸리는 대조군과의 정량적 효율성 비교.

### 2. Q-Learning AI 경로 학습기 (`ai_simulator.html`)
* **개요**: 로봇이 아무런 사전 지식 없이 물류창고 격자 공간(Grid World)을 방황하며, 반복 학습(Episode)을 통해 스스로 최단 회피 경로를 터득하는 **강화학습(Reinforcement Learning)** 모델.
* **학습 포인트**:
  * **실시간 Q-Table 시각화**: 각 격자 내의 동서남북 방향별로 학습된 가치함수(Q-value) 크기를 보라색 화살표의 선명도와 굵기로 렌더링. 에피소드가 진행될수록 목적지까지 이어지는 가치선(Value Path)이 뚜렷해지는 과정을 실시간 관찰.
  * **수렴도 대시보드**: 누적 에피소드, 스텝 수, 즉시 보상, 평균 보상 추이를 실시간 그래프처럼 갱신하여 인공지능 모델의 수렴 현상 증명.

---

## 💻 프로젝트 구조 및 실행 방법

### 파일 구조
```
c:/독밤/
├── index.html          # [메인] ACS GOA 관제 시뮬레이터 화면
├── style.css           # ACS GOA 시뮬레이터 전용 스타일 및 공통 네비게이션
├── app.js              # ACS GOA 시뮬레이터 로직 코어
├── ai_simulator.html   # [서브] Q-Learning AI 경로 학습기 화면
├── ai_style.css        # Q-Learning 시뮬레이터 전용 스타일 (AI Purple Theme)
├── ai_app.js           # Q-Learning 알고리즘 및 격자 가치 렌더러 코어
└── README.md           # 프로젝트 전체 안내 문서
```

### 실행 방법
본 프로젝트는 **Vanilla JS 및 HTML5 Canvas**로 제작되어 별도의 라이브러리나 백엔드 서버 없이 즉시 구동됩니다.
1. 저장소를 클론하거나 다운로드합니다.
2. **`index.html`** 또는 **`ai_simulator.html`** 파일을 더블 클릭하여 크롬/엣지 등의 웹 브라우저에서 실행합니다.
3. 상단의 **탭 네비게이션 헤더**를 통해 두 시뮬레이터를 실시간으로 전환하며 탐구할 수 있습니다.

---

## 🎓 고등학교 생활기록부 교과 탐구 가이드 (세특 활용)

### 📐 기하 (Vectors)
* **GOA 관제**: 로봇과 적재 랙 사이의 거리 $r$에 따른 반발 척력 벡터 $\vec{F}_{repulsion} = s(r)\hat{u}$를 계산하고, 목적지 인력 벡터와 합성하여 실시간 진로를 보정하는 '벡터의 덧셈과 실수배' 개념 증명.
* **Q-Learning**: 학습된 Q-table의 각 요소를 위치별 4차원 방향 벡터로 정의하고, 최적 정책 $\pi^*(s) = \operatorname{argmax}_a Q(s, a)$가 목적지를 향한 단위 방향 벡터들의 시퀀스로 수렴하는 과정을 벡터 매핑으로 해석.

### 📈 미적분 (Optimization)
* **Q-learning 벨만 최적화**: 
  $$Q(s, a) \leftarrow Q(s, a) + \alpha \left[ R(s, a) + \gamma \max_{a'} Q(s', a') - Q(s, a) \right]$$
  보상 함수 $R$과 할인율 $\gamma$의 변화에 따른 가치 평가 함수의 기울기 변화 및 수렴 속도(시간에 따른 변화율) 분석. Epsilon($\epsilon$) 감쇄율을 일종의 경사하강법(Gradient Descent) 스케줄러 개념과 연계하여 탐구.

### 💻 정보과학 및 인공지능 수학 (Algorithms)
* **상태 전이와 탐험**: Epsilon-Greedy 정책 하에서 무작위 탐색(Exploration)과 가치 기반 활용(Exploitation) 간의 Trade-off 관계 분석.
* **강화학습 제어**: 정적 A* 알고리즘의 한계를 극복하는 학습형 에이전트의 유연성과 계산 복잡도 분석.
