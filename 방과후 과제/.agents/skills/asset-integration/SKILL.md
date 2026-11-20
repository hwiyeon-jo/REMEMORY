---
name: asset-integration
description: Register supplied RE MEMORY card art, portraits, enemy art, or backgrounds and verify fallback rendering.
---

1. [에셋 가이드](../../../docs/ASSET_GUIDE.md)에 맞춰 제공 파일을 `public/assets`의 용도별 폴더에 넣는다.
2. `src/data/assets.ts`에서 카드 `assetId`, 캐릭터 `portraitAssetId`, 적 ID 또는 `background_` ID를 파일 상대 경로와 연결한다.
3. 카드 보상과 전투 손패, 스토리의 인물 초상과 배경을 확인한다. 로드 실패는 공통 `Visual`에서 처리하므로 카드 단위 UI에는 중복 처리를 추가하지 않는다.
4. 누락 경로를 브라우저에서 재현해 기본 도형으로 대체되고 버튼 배치가 유지되는지 확인한다.
5. 오디오 파일은 `audio` 폴더에 둔다. 실제 재생 연동은 브라우저 입력 이벤트와 설정 저장을 고려해 별도로 구현한다.
