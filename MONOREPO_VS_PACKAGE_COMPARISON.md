# Monorepo vs 별도 패키지 배포 비교

## 📊 전체 비교표

| 항목 | Monorepo | 별도 NPM 패키지 |
|------|----------|----------------|
| **초기 설정 복잡도** | 중간 | 높음 |
| **개발 속도** | 매우 빠름 | 느림 |
| **버전 관리** | 단순 | 복잡 |
| **CI/CD** | 단일 파이프라인 | 다중 파이프라인 |
| **코드 공유** | 즉시 | 배포 후 |
| **타입 안정성** | 완벽 | 중간 |
| **팀 협업** | 쉬움 | 어려움 |

## 🏗️ Architecture 비교

### Option 1: Monorepo (추천 ✅)
```
bowl-chopstick-monorepo/
├── apps/
│   ├── bowl/                 # DB 관리 도구
│   │   └── src-tauri/
│   └── chopstick/            # Git 관리 도구
│       └── src-tauri/
├── packages/
│   ├── ui/                   # 공유 UI
│   ├── design-system/        # 디자인 토큰
│   └── utils/                # 공유 유틸
└── turbo.json
```

### Option 2: 별도 패키지
```
# Repository 1: UI 라이브러리
bowl-ui/
├── src/
├── package.json (published to npm)
└── README.md

# Repository 2: Bowl 앱
bowl/
├── src/
├── package.json (depends on @bowl/ui)
└── src-tauri/

# Repository 3: Chopstick 앱
chopstick/
├── src/
├── package.json (depends on @bowl/ui)
└── src-tauri/
```

## 🎯 Monorepo 장점 (추천하는 이유)

### 1. **즉각적인 개발 피드백**
```typescript
// packages/ui/src/components/GitBranch.tsx 수정하면
// apps/chopstick에서 바로 반영됨 (HMR)
export const GitBranch = () => {
  // 변경사항이 즉시 양쪽 앱에 반영
}
```

### 2. **타입 안정성**
```typescript
// packages/ui/src/types.ts
export interface GitCommit {
  hash: string;
  message: string;
  author: string;
}

// apps/chopstick/src/App.tsx
import { GitCommit } from '@bowl-mono/ui'; // 타입 자동완성, 체크
```

### 3. **단일 버전 관리**
```json
// 한 번의 커밋으로 모든 변경사항 관리
{
  "version": "1.0.0", // 모든 패키지가 동기화
}
```

### 4. **공유 설정**
```javascript
// turbo.json
{
  "pipeline": {
    "bowl:dev": { /* ... */ },
    "chopstick:dev": { /* ... */ },
    "ui:build": { /* ... */ }
  }
}
```

## ⚠️ 별도 패키지의 단점

### 1. **개발 속도 저하**
```bash
# UI 컴포넌트 수정 시 워크플로우
1. bowl-ui 저장소에서 수정
2. npm run build
3. npm publish (또는 npm link)
4. bowl/chopstick 저장소에서 npm update
5. 테스트
# 매우 번거로움!
```

### 2. **버전 충돌**
```json
// bowl/package.json
{
  "dependencies": {
    "@bowl/ui": "^1.2.0" // 버전 불일치 가능
  }
}

// chopstick/package.json
{
  "dependencies": {
    "@bowl/ui": "^1.1.0" // 다른 버전!
  }
}
```

### 3. **타입 동기화 문제**
```typescript
// UI 라이브러리 타입 변경 시
// 각 앱에서 별도로 업데이트 필요
// 타입 불일치로 인한 런타임 에러 가능
```

## 🚀 Chopstick (Git 도구) 특화 구조

### Monorepo에서 Chopstick 구현
```typescript
// apps/chopstick/src/features/
├── git-graph/          # Git 히스토리 시각화
├── branch-manager/     # 브랜치 관리
├── commit-viewer/      # 커밋 뷰어
├── diff-viewer/        # 차이점 표시
└── merge-conflict/     # 충돌 해결 도구

// packages/ui/src/components/git/
├── CommitCard.tsx      # Bowl & Chopstick 공유
├── BranchTree.tsx      # Git 브랜치 트리 UI
├── DiffViewer.tsx      # 코드 차이 표시
└── StatusBadge.tsx     # 상태 배지
```

### 공유 가능한 컴포넌트
```typescript
// Bowl & Chopstick 모두 사용
- StatusBar (DB 상태 / Git 상태)
- SplitPane (테이블 뷰 / 코드 뷰)
- CommandPalette (DB 명령 / Git 명령)
- TreeView (테이블 구조 / 파일 구조)
- Terminal (SQL 콘솔 / Git 터미널)
```

## 📈 실제 개발 시나리오

### Monorepo 워크플로우
```bash
# 1. UI 컴포넌트 수정
cd packages/ui
# GitGraph 컴포넌트 수정

# 2. 양쪽 앱에서 즉시 테스트
pnpm dev # Bowl & Chopstick 동시 실행

# 3. 커밋 한 번으로 완료
git commit -m "feat: improve GitGraph component"
```

### 별도 패키지 워크플로우
```bash
# 1. UI 저장소 이동
cd ../bowl-ui
# 수정 작업...

# 2. 빌드 & 배포
npm run build
npm version patch
npm publish

# 3. Bowl 저장소
cd ../bowl
npm update @bowl/ui
npm run dev # 테스트

# 4. Chopstick 저장소
cd ../chopstick
npm update @bowl/ui
npm run dev # 테스트

# 5. 각각 커밋
# 총 3개 저장소에서 작업 필요!
```

## 🎯 추천: Monorepo + Chopstick

### 이유
1. **빠른 개발**: UI 수정이 즉시 반영
2. **일관성**: 동일한 버전, 동일한 스타일
3. **협업**: 한 저장소에서 모든 작업
4. **Git 도구 특성**: UI 공유가 많음

### Chopstick 기능 예시
```typescript
// apps/chopstick/src/commands/
├── git-status.ts       // git status 시각화
├── git-log.ts         // 커밋 히스토리
├── git-branch.ts      // 브랜치 관리
├── git-merge.ts       // 머지 도구
└── git-stash.ts       // Stash 관리

// Tauri 백엔드 (Rust)
// apps/chopstick/src-tauri/src/
├── git_operations.rs   // Git 명령 실행
├── repo_watcher.rs    // 파일 변경 감지
└── diff_parser.rs     // Diff 파싱
```

## 💡 최종 권장사항

### Monorepo 선택하세요! ✅
- **개발 속도** 3-5배 향상
- **유지보수** 훨씬 쉬움
- **타입 안정성** 보장
- **버전 관리** 단순

### 별도 패키지는 이런 경우만:
- 외부 팀과 UI 공유 필요
- 독립적인 릴리즈 주기 필요
- 보안상 코드 분리 필요

## 🛠️ Monorepo 구현 전략

### Phase 1: 기본 구조
```bash
# 1주차
- Monorepo 구조 설정
- Bowl 마이그레이션
- 공통 UI 추출
```

### Phase 2: Chopstick 개발
```bash
# 2-3주차
- Chopstick 앱 스캐폴딩
- Git 기능 구현
- UI 컴포넌트 공유
```

### Phase 3: 최적화
```bash
# 4주차
- 빌드 최적화
- CI/CD 설정
- 문서화
```

## 결론

**Monorepo를 강력히 추천합니다!** 특히 Bowl과 Chopstick처럼:
- 동일한 디자인 시스템 사용
- 비슷한 UI 패턴 (트리뷰, 상태바, 패널)
- 한 명/팀이 개발
- 빠른 반복 개발 필요

별도 패키지는 관리 오버헤드가 너무 큽니다!