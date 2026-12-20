---
title: 球面上的两个零点
description: 拖动时间切片，观察弱 Kähler 测地线在两个分歧点处的退化，理解 AIMPL 2.5 中的正下界问题。
hide:
  - navigation
  - toc
  - tags
  - footer
---

<div class="hm-paper" data-aimpl>
  <div class="paper-heading">
    <div>
      <p class="paper-kicker">AIMPL　2.5</p>
      <h1>球面上的两个零点</h1>
      <p class="paper-lead">这条弱 Kähler 测地线的两个端点都正定。在 ¼ ≤ <i>t</i> ≤ ¾ 这段时间里，纤维形式在 <i>0</i> 和 <i>∞</i> 处消失，两点附近的时空形式仍保持秩一。</p>
    </div>
    <a class="paper-cite" href="https://arxiv.org/abs/2611.07451">arXiv:2611.07451 ↗</a>
  </div>

  <div class="paper-controls" hidden>
    <div class="paper-slider">
      <output for="aimpl-time" data-part="value">t = 0.50</output>
      <button type="button" data-time="25" aria-label="时间设为四分之一">¼</button>
      <div class="paper-scrub">
        <input id="aimpl-time" type="range" min="25" max="75" step="1" value="50" data-part="time" aria-label="测地线的时间参数">
        <div class="paper-stops" data-part="stops" role="group" aria-label="固定零叶，比较鞍点前后">
          <button type="button" data-time="36" aria-label="鞍点下方，时间 0.36">0.36</button>
          <button type="button" data-time="50" aria-label="经过鞍点，时间 0.50">0.50</button>
          <button type="button" data-time="64" aria-label="鞍点上方，时间 0.64">0.64</button>
        </div>
      </div>
      <button type="button" data-time="75" aria-label="时间设为四分之三">¾</button>
    </div>
    <div class="paper-actions">
      <button type="button" data-part="chooseLeaf" aria-pressed="false">让零叶跟随切片</button>
      <button type="button" data-part="point">看 ∞ 处</button>
      <button type="button" data-part="reset">复原</button>
      <button type="button" data-part="copy" aria-live="polite">复制链接</button>
    </div>
    <input type="text" data-part="url" aria-label="手动复制当前图解链接" readonly hidden>
    <nav class="paper-jumps" aria-label="图解目录">
      <a href="#sphere">Ⅰ　球面</a>
      <a href="#slice">Ⅱ　零叶</a>
      <a href="#eigenvalue">Ⅲ　特征值</a>
    </nav>
  </div>
  <div class="paper-status" hidden>
    <span data-part="readout" aria-live="polite"></span>
    <span>拖动图形或用方向键旋转，Home 键复原视角。</span>
  </div>
  <noscript><p>启用 JavaScript 后可旋转图形、移动时间切片。下文的图注和公式可直接阅读。</p></noscript>

  <div class="paper-plates">
    <figure id="sphere">
      <canvas data-part="earth" aria-label="黎曼球面上，红点代表零和无穷远，青色区域内弱解与模型相等。用方向键旋转。" tabindex="0"></canvas>
      <figcaption>
        <h2><span>I</span>二重覆盖</h2>
        <p>取 <i>F(z) = (z² − 1)/(z² + 1)</i>。红点标出两个分歧点，细圈标出当前所选的点。在球面正面的青色区域内，弱解与拉回模型精确相等（<a href="#model-domain">命题 4.3</a>）。</p>
      </figcaption>
    </figure>
    <figure id="slice">
      <canvas data-part="leaf" aria-label="零叶的时间投影呈鞍形。切片经过鞍点时，两条交线在这里相交。用方向键旋转。" tabindex="0"></canvas>
      <figcaption>
        <h2><span>II</span>零叶与切片</h2>
        <p data-part="leafNote">固定一张零叶 H = τF(z) = c，取 |c| = √e。移动时间切片，观察朱色交线在 t = ½ 两侧怎样换向。</p>
      </figcaption>
    </figure>
    <figure id="eigenvalue">
      <canvas data-part="bowl" aria-label="纤维特征值的图像在分歧点与零平面相切，红线为实轴截线。用方向键旋转。" tabindex="0"></canvas>
      <figcaption>
        <h2><span>III</span>纤维特征值</h2>
        <p>高度表示相对于 <i>2ω</i><sub>FS</sub> 的特征值 <i>λ</i><sub>t</sub>。在 <i data-part="where">z = 0</i> 附近，<i>λ</i><sub>t</sub> 的首项约为 <i data-part="leading">1.573 |z|²</i>。碗底始终落在零平面上（<a href="#fibre-formula">式 (2.5)</a>）。</p>
      </figcaption>
    </figure>
  </div>

  <section class="paper-proof">
    <figure>
      <canvas data-part="profile" aria-label="沿实轴放大后的三条曲线。中心处两个端点的特征值都为五乘十的负七次方，中间时刻的特征值为零。"></canvas>
      <figcaption>取 <i data-part="real">z = x</i>，放大到 |<i>x</i>| ≤ 0.001。纵轴单位为 10⁻⁶。</figcaption>
    </figure>
    <div>
      <h2>正下界去了哪里？</h2>
      <p>看放大图的中央。修补后，两个端点的特征值在这里都升到了 <i>5 × 10</i><sup>−7</sup>。红线对应滑块选定的时刻，它始终与横轴相切。</p>
      <p>AIMPL 2.5 问的是，光滑近似解的纤维度量能否共用一个正下界？若有这样的下界，由于势一致收敛，取流的弱极限后它仍然成立。可这里的极限在零点附近光滑。任取一个正数，总能找到一小片区域，特征值处处比它小。</p>
      <p>固定图中的时间，以任一分歧点为中心取充分小的闭坐标盘 <i>K</i>。当近似参数 <i>δ</i> 趋于零时，盘上特征值的最小值也趋于零（<a href="https://arxiv.org/pdf/2611.07451">推论 1.2 ↗</a>）。</p>
      <div class="paper-eq">min<sub>K</sub> λ<sub>δ,t</sub> ⟶ 0　(δ ↓ 0).</div>
    </div>
  </section>

  <details class="paper-derivation">
    <summary>图中的公式和适用范围</summary>
    <div class="paper-formulas">
      <p id="model-domain">令 <i>t = log |τ|</i>，取 <i>ω = 2ω</i><sub>FS</sub>，设 <i>H(z, τ) = τ F(z)</i>。按预印本命题 4.3，在下列开集内，修补端点后的弱测地线和原模型精确相等。</p>
      <div class="paper-eq">√(21/20) &lt; |τ F(z)| &lt; e √(19/20).</div>
      <p>图 I 在球面正面标出这个区域。对淡色部分不作推断。分别在 0 和 ∞ 附近取坐标 <i>ξ = z</i> 和 <i>ξ = 1/z</i>。因 <i>F(1/z) = −F(z)</i>，两个坐标下的特征值公式相同。图 III 只画 |<i>ξ</i>| ≤ 0.32 的圆盘。对 ¼ ≤ <i>t</i> ≤ ¾，整个圆盘都在上述开集内。</p>
      <p>图 II 画出零叶 <i>H = c</i> 在 (<i>Re ξ, Im ξ, log |τ|</i>) 上的投影。取 <i>s = log |c|</i>，叶上的时间满足</p>
      <div class="paper-eq">T(ξ) = s − log |F(ξ)|<br>= s + 2 Re(ξ²) + O(|ξ|⁶).</div>
      <p>固定零叶时取 <i>s = ½</i>。让零叶跟随切片时取 <i>s = t</i>，每个时刻都画经过所选分歧点的新叶。图中平面为 <i>T = t</i>，所画叶片满足 |<i>Re ξ</i>|, |<i>Im ξ</i>| ≤ 0.344。鞍形来自时间投影。在分歧点，<i>d</i><sub>X</sub><i>H = 0</i>，但 <i>∂</i><sub>τ</sub><i>H = ±1</i>，因此总形式 <i>H</i><sup>∗</sup><i>ω</i><sub>FS</sub> 仍有秩一。</p>
      <p id="fibre-formula">图 III 中，令 <i>ω + dd</i><sup>c</sup><sub>X</sub><i>u</i><sub>t</sub> = <i>λ</i><sub>t</sub><i>ω</i>。将式 (2.5) 的局部系数除以背景度量的系数，记 <i>q = e</i><sup>2t</sup>，得到</p>
      <div class="paper-eq">λ<sub>t</sub>(ξ) = <span class="paper-fraction"><span>8q |ξ|²(1 + |ξ|²)²</span><span>(|1 + ξ²|² + q |1 − ξ²|²)²</span></span> .</div>
      <p>放大图采用式 (3.4) 的端点修补。在每个坐标盘中心附近，<i>b = 10</i><sup>−8</sup><i> h(100|ξ|²)</i>，其中 <i>h(r) = r exp(−r/(1−r))</i>。将 <i>∂</i><sub>ξ</sub><i>∂</i><sub>ξ̄</sub><i>b</i> 除以背景系数后加到两条端点模型曲线上。三条实轴截线分别对应修补后的两个端点和极限弱解，未对正参数 <i>δ</i> 的近似解做数值模拟。</p>
      <p>参见 <a href="https://arxiv.org/abs/2611.07451">arXiv:2611.07451</a> 的定理 1.1、推论 1.2、命题 4.3 和第 6.1 节。</p>
    </div>
  </details>
  <p class="paper-end"><a href="../">← 论文目录</a><a href="https://arxiv.org/pdf/2611.07451" lang="en">Branched Covers and Fiberwise Degeneration along Weak Kähler Geodesics ↗</a></p>
</div>
