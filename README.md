# ACS GOA | Swarm Intelligence Logistics Simulator
> **메뚜기 최적화 알고리즘(GOA) 기반의 ACS(AGV/AMR Control System) 로봇 물류 병목 현상 해결 시뮬레이터**

본 프로젝트는 물류 자동화 환경에서 다중 무인 운반 로봇(AGV/AMR)의 혼잡 및 교차로 병목 현상을 해결하기 위해, 생체 모방 알고리즘인 **메뚜기 최적화 알고리즘 (Grasshopper Optimization Algorithm, GOA)**의 물리적 상호작용 개념을 관제 시스템(ACS)에 접목한 인터랙티브 시뮬레이터입니다.

---

## 🌟 주요 특징 (Key Features)

* **실시간 물리 엔진 시각화**: Canvas API를 활용하여 각 로봇에 작용하는 **목적지 인력 벡터 (Attraction - Blue Arrow)** 및 **상호 반발력 벡터 (Repulsion - Red Arrow)**를 실시간 렌더링.
* **알고리즘 비교 분석**: 
  * **Static A* Mode**: 정적 경로만 추종하여 교차로 병목 및 무한 교착 상태(Deadlock)를 초래하는 기존 방식.
  * **ACS GOA Mode**: 군집 지능(Swarm Intelligence)의 상호 척력을 통해 스스로 병목을 우회하고 흐름을 유지하는 최적화 방식.
* **대시보드 통계 분석**: 누적 물류 처리량, 평균 대기 지연 시간, 교착 상태 발생 빈도, 시스템 효율성 등 4대 핵심 물류 지표 실시간 추적.
* **실시간 제어 및 조율**: 로봇 대수, 시뮬레이션 속도, GOA의 반발 계수($c_1$), 인력 계수($c_2$) 매개변수를 실시간으로 조절하며 임계값 탐구 가능.

---

## 📂 파일 구조 (Project Structure)

```
C:/독밤/
├── index.html     # 시뮬레이터 UI 및 모니터링 대시보드 마크업
├── style.css      # 프리미엄 글래스모피즘 다크 테마 디자인 시스템
└── app.js         # A* 경로 탐색 및 GOA 벡터 연산, Canvas 물리 렌더링 코어
```

---

## 💻 실행 방법 (How to Run)

본 시뮬레이터는 외부 의존성 없이 작동하는 순수 **Vanilla JS / HTML5 Canvas**로 구현되어 있어, 별도의 서버 설정 없이 즉시 실행 가능합니다.

1. 본 저장소를 클론(Clone)하거나 다운로드합니다.
2. `index.html` 파일을 크롬(Chrome)이나 엣지(Edge) 등의 웹 브라우저에서 실행합니다.

---

## 🎓 학술 탐구 및 세특 활용 포인트 (Academic Insights)

* **기하 (Vectors)**: 로봇 개체 간 위치 벡터 $\vec{X}_j - \vec{X}_i$와 힘의 크기 스칼라를 곱해 합력(Resultant Force) 벡터 $\vec{F}$를 계산하는 물리적 메커니즘 분석.
* **미적분 (Optimization)**: 목적 함수(이동 시간 최소화 및 충돌 리스크 최소화)의 최적 해를 찾기 위해 변화율(Gradient)을 바탕으로 속도 벡터를 보정하는 미분 제어.
* **정보과학 (Algorithms)**: 정적 A* 그래프 탐색의 한계를 보완하기 위해 메타휴리스틱(Meta-heuristic) 군집 알고리즘을 결합한 하이브리드 관제 시스템의 효율성 검증.
