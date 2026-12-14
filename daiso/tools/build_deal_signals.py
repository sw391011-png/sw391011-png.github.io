"""랭킹킹은 /rankingking/ 로 옮겼습니다. 예전 명령(python3 daiso/tools/build_deal_signals.py)도 그대로 돌도록 새 위치의 스크립트를 실행합니다."""
import runpy
import sys
from pathlib import Path

target = Path(__file__).resolve().parents[2] / "rankingking" / "tools" / "build_deal_signals.py"
sys.argv[0] = str(target)
sys.path.insert(0, str(target.parent))
runpy.run_path(str(target), run_name="__main__")
