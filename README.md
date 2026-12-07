# 英语阅读助手（翻译与发音）

<p align="center">
  <img src="icon.png" alt="Translator Extension Icon" width="128" />
</p>

本项目是基于 [AnYi-0/Translator](https://github.com/AnYi-0/Translator) 的本地开发版本，在原有离线翻译能力上增加了英文划词发音。上游项目采用 Apache-2.0 协议，详见本目录的 [LICENSE.txt](LICENSE.txt)。

当前版本为 1.7.1，已移除扩展弹窗中的内联事件处理器，以兼容 Chrome Manifest V3 的内容安全策略；支持输入文本朗读、速度控制、循环播放、英文逐词朗读与第一版跟读评分；手动将来源语言设为中文时，目标语言会默认切换为英语。跟读评分遇到麦克风权限、无语音或浏览器服务不可用时，会在插件内说明原因，不再将这些可预期情况记为扩展错误。

插件使用 Chrome 138+ 的本地 Translator API 完成翻译；英文发音通过浏览器和操作系统已安装的语音引擎播放。选中的文本不会为发音功能发送到第三方服务，因此第一版不需要服务器、账号或 API 密钥。

## 特性
- 自动检测来源语言（LanguageDetector）
- 目标语言可选（默认中文）
- 手动选择中文来源时，目标语言默认切换为英语
- 使用浏览器内置 Translator API 本地翻译，隐私安全
- 首次使用自动下载模型，后续离线可用，响应更快
- 一键复制翻译结果
- 朗读翻译结果
- 输入文本旁一键朗读原文
- 支持 0.75×、1×、1.25× 朗读速度，以及循环播放
- 支持英文单词和短句逐词朗读
- 支持跟读评分：使用浏览器语音识别结果计算文本匹配度
- 支持自动/手动翻译当前网页
- 一比一还原Google原生网页翻译
- 选中任意文本即可自动翻译
- 选中英文单词或短语时，浮层会同时显示原文以及“美式发音”“英式发音”按钮
- 发音使用浏览器本地语音合成；未安装对应口音声音时，浏览器会自动选择可用的英语声音
- 增加漂浮翻译开关
- ✨ **增加网址白名单功能**： 增加网址白名单功能，如果开启自动翻译网页功能，则不会自动翻译白名单内的网址。（V1.5.0新增功能）

## 运行要求
- Chrome 版本：138+（支持 Translator 与 LanguageDetector）
- 系统或浏览器中至少有一个可用的英语语音包；安装英式或美式语音包可改善对应口音的效果
- 跟读评分需要 Chrome 提供 SpeechRecognition 或 webkitSpeechRecognition，并在首次使用时允许麦克风权限

## 安装与加载（开发者模式）
1. 打开 Chrome 地址栏：chrome://extensions
2. 打开右上角“开发者模式”开关
3. 点击“加载已解压的扩展程序”，选择本项目文件夹
4. 点击工具栏扩展图标，设置目标语言，并开启“划词翻译与英语发音”

## 发音功能的使用方式
1. 在网页中选中一个英文单词或英文短语。
2. 等待本地翻译结果浮层出现。
3. 点击“美式发音”或“英式发音”播放原文；发音不会自动播放。

## 朗读增强与跟读评分
1. 在弹窗输入框中填写单词或短句。
2. 在“朗读设置”中选择速度，可按需打开“循环”或“英文逐词”。再次点击正在播放的“停止”按钮即可停止朗读。
3. 点击“跟读评分”，根据浏览器提示允许麦克风后朗读输入文本。
4. 插件会显示浏览器识别文本与参考文本的匹配度，并给出简单练习建议。

跟读评分是“语音识别文本匹配度”，适合自测是否读出了接近的单词或短句；它不是音素、重音或连读层面的专业发音评测。

第一版只为由英文字母、空格、连字符或撇号组成的英文单词和短语显示发音入口，避免对网址、数字及混合内容产生误读。音标和真人录音属于后续词典数据能力，不包含在当前离线版本中。

## 插件截图

![插件截图](/image/translator.png)

![插件截图](/image/select.png)

## 常见问题（FAQ）
- 首次使用提示需要下载模型？
  - 正常现象。等待下载完成后即可离线使用。
- 提示语言冲突？
  - 某些来源/目标组合不可用，建议切换其他目标语言重试。
- 朗读没有声音？
  - 请确认系统音量与可用的英语语音包。若未安装所选口音的声音，浏览器会回退到其他可用英语声音。
- 为什么看不到美式/英式发音按钮？
  - 请先在插件面板开启“划词翻译与英语发音”，并确认选中的是英文单词或短语；当前版本不为网址、数字和中英混合文本显示该按钮。
- 跟读评分为什么无法启动？
  - 请确认已在 Chrome 中允许麦克风权限，并检查系统中是否存在可用麦克风。部分 Chrome 环境的语音识别还需要网络连接。

## License
本项目采用 Apache License 2.0 开源协议。

Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.

## 隐私政策

英语阅读助手不会采集用户数据。翻译使用浏览器的本地 Translator API，英文发音使用浏览器本地语音合成；本版本不会将选中的文本发送到第三方服务。

跟读评分仅在你点击“跟读评分”后调用浏览器的语音识别能力。扩展自身不会录制、保存或主动上传音频；但 Chrome 的语音识别实现可能使用浏览器提供的在线服务，是否经网络处理取决于你的 Chrome 与系统配置。请仅在你接受该浏览器行为时启用此功能。

你可以检查本目录的源代码，并审阅浏览器扩展声明的权限。上游项目地址为：https://github.com/AnYi-0/Translator/
