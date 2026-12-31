import { Portrait } from './Portrait';

export function Start({ canContinue, onNew, onContinue }: { canContinue: boolean; onNew: () => void; onContinue: () => void }) {
  return (
    <div className="start">
      <div className="start-card">
        <div className="start-art" aria-hidden="true">
          <Portrait role="花旦" size={96} />
          <Portrait role="老生" size={96} />
          <Portrait role="丑角" size={96} />
          <Portrait role="武生" size={96} />
          <Portrait role="小生" size={96} />
        </div>
        <h1>乡间戏班</h1>
        <p className="tag">带着春和班走乡串镇，把锣鼓声唱成十里八乡都认的招牌。</p>
        <ul className="how">
          <li>
            <b>接台口</b>：庙会、寿宴、祠堂，每家东家口味不同，谈价、收订金。
          </li>
          <li>
            <b>排戏赶场</b>：选对戏、定好角儿，算好路程和天气，提前一天到地头搭台。
          </li>
          <li>
            <b>演出救场</b>：三幕戏，台上出岔子要当场救。掌声高了，加演、打赏、声望都来。
          </li>
          <li>
            <b>老戏传承</b>：收残卷、收徒弟、学绝活。一年内把春和班做成名班，在秋季大庙会对台戏里夺魁。
          </li>
        </ul>
        <div className="btns center">
          <button className="btn primary big" onClick={onNew}>
            开班（新的一年）
          </button>
          {canContinue && (
            <button className="btn big" onClick={onContinue}>
              继续上次的戏班
            </button>
          )}
        </div>
        <p className="muted small">所有戏名、人物均为虚构，唱段与动作以写意方式呈现。进度自动存在本机浏览器里。</p>
      </div>
    </div>
  );
}
