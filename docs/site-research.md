# Wildsen design and engineering reading list

I reviewed selected sections of 200 pages, including research abstracts, component guidance, technical references and portfolio examples. The count refers to distinct pages, with several pages from the same publisher. Each note is a recommendation for Wildsen, including ideas for future testing.

## What changed

- A new [AI Upscaler project link](https://wildsens.github.io/My_best_work/convertor/?mode=ai) opens the right mode directly from Selected work. [Ribant Office](https://ribant.org/) and [Pentagram](https://www.pentagram.com/) informed the project presentation.
- The converter has a theme switch, stronger focus states, clearer selection cues and a quieter progress announcement. See [WCAG status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) and [visible focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html).
- A video comparison control keeps the playback position. Progress uses completed frames and elapsed time, since [encoder callbacks can vary](https://ffmpegwasm.netlify.app/docs/getting-started/usage/).
- The model is [Anime4K CNN x2 S](https://github.com/bloc97/Anime4K/blob/master/glsl/Upscale/Anime4K_Upscale_CNN_x2_S.glsl). The papers below inform testing and limitations. They describe other approaches, including [temporal alignment](https://arxiv.org/abs/2104.13371), which this per-frame implementation lacks.

## What to measure next

1. Check representative phone hardware with a short clip before tuning the video batch size.
2. Compare line art, faces and compressed video at 100% magnification, especially moving edges.
3. Measure loading, layout stability and responsiveness on real visits before adding more artwork or effects.


## Portfolio navigation

1. **[Ribant Office](https://ribant.org/)** · ribant.org — Keep a short project index and a visible theme control. Give Wildsen its own artwork.
2. **[Brittany Chiang](https://brittanychiang.com/)** · brittanychiang.com — Say what Makar builds before listing technical skills.
3. **[Josh W. Comeau](https://www.joshwcomeau.com/)** · joshwcomeau.com — Give experiments a short explanation and a working example.
4. **[Bruno Simon](https://bruno-simon.com/)** · bruno-simon.com — Let the hero be playful while keeping the work reachable through links.
5. **[Julian Shapiro](https://www.julian.com/)** · julian.com — Make a small number of useful projects easy to find again.
6. **[Rauno Freiberg](https://rauno.me/)** · rauno.me — Separate experiments from finished work with clear names.
7. **[Seyi — Developer](https://www.seyi.dev/)** · seyi.dev — Describe each interactive project by the experience it offers.
8. **[Paco Coursey](https://paco.me/)** · paco.me — Let one precise interaction demonstrate craft, such as the image divider.
9. **[Lee Robinson](https://leerob.com/)** · leerob.com — Use a short introduction and links for the longer story.
10. **[Tania Rascia's Website](https://www.taniarascia.com/)** · taniarascia.com — Give visitors direct access to tools and the creator’s open-source work.
11. **[Robin Wieruch - Freelance Full-Stack Software Engineer for AI and Product](https://www.robinwieruch.de/)** · robinwieruch.de — Name specific capabilities instead of promising general expertise.
12. **[Sara Soueidan](https://www.sarasoueidan.com/)** · sarasoueidan.com — Explain how design and development fit together in the project descriptions.

## Creative direction

13. **[Pentagram](https://www.pentagram.com/)** · pentagram.com — Pair project names with a sentence about what the work accomplishes.
14. **[Studio Feixen](https://www.studiofeixen.ch/)** · studiofeixen.ch — Give a working tool its own place among the design projects.
15. **[Stink Studios](https://www.stinkstudios.com/)** · stinkstudios.com — Keep the studio introduction close to the project index.
16. **[Instrument](https://www.instrument.com/)** · instrument.com — Offer a clear route from selected work to the full catalogue.
17. **[BASIC/DEPT®](https://www.basicagency.com/)** · basicagency.com — Distinguish self-directed experiments from projects built for communities.
18. **[COLLINS](https://wearecollins.com/)** · wearecollins.com — Use concrete evidence of work, such as an export someone can try.
19. **[Locomotive](https://locomotive.ca/en)** · locomotive.ca — Preserve the creator’s voice in the introduction and about section.

## Form controls

20. **[File upload](https://design-system.service.gov.uk/components/file-upload/)** · design-system.service.gov.uk — Start with a built-in sample for people who prefer to keep their files private.
21. **[Button](https://design-system.service.gov.uk/components/button/)** · design-system.service.gov.uk — Use different verbs for conversion, download and cancellation.
22. **[Radios](https://design-system.service.gov.uk/components/radios/)** · design-system.service.gov.uk — Show the active scale as a single choice among mutually exclusive options.
23. **[Select](https://design-system.service.gov.uk/components/select/)** · design-system.service.gov.uk — Keep the common formats visible alongside the complete format list.
24. **[Fieldset](https://design-system.service.gov.uk/components/fieldset/)** · design-system.service.gov.uk — Group scaling, quality and output choices under a meaningful legend.
25. **[Details](https://design-system.service.gov.uk/components/details/)** · design-system.service.gov.uk — Keep the full format matrix and practical limitations in a disclosure.
26. **[Back link](https://design-system.service.gov.uk/components/back-link/)** · design-system.service.gov.uk — Give the return link a specific destination, Programs & Scripts.
27. **[Warning text](https://design-system.service.gov.uk/components/warning-text/)** · design-system.service.gov.uk — Reserve strong warnings for meaningful risks such as opening restored files.
28. **[Error message](https://design-system.service.gov.uk/components/error-message/)** · design-system.service.gov.uk — Tell the visitor which limit they hit and what they can change.
29. **[Error summary](https://design-system.service.gov.uk/components/error-summary/)** · design-system.service.gov.uk — Report batch failures together and keep each item’s error available.
30. **[Notification banner](https://design-system.service.gov.uk/components/notification-banner/)** · design-system.service.gov.uk — Keep file-specific notices in the converter panel.

## Interaction patterns

31. **[File uploader](https://www.carbondesignsystem.com/building-blocks/core/components/file-uploader/guidelines)** · carbondesignsystem.com — Support both dropping files and opening the system picker.
32. **[Loading](https://www.carbondesignsystem.com/building-blocks/core/components/loading/guidelines)** · carbondesignsystem.com — Show that the media engine is starting even before progress is measurable.
33. **[Inline loading](https://www.carbondesignsystem.com/building-blocks/core/components/inline-loading/guidelines)** · carbondesignsystem.com — Keep processing feedback near the action that started the job.
34. **[Button](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines)** · carbondesignsystem.com — Include the actual target in the action label, such as AI upscale 2×.
35. **[Slider](https://www.carbondesignsystem.com/building-blocks/core/components/slider/guidelines)** · carbondesignsystem.com — Pair the comparison handle with a readable value and keyboard controls.
36. **[Notification](https://www.carbondesignsystem.com/building-blocks/core/components/notification/guidelines)** · carbondesignsystem.com — Keep actionable results visible until the user deals with them.

## Navigation and layout

37. **[Header](https://designsystem.digital.gov/components/header/)** · designsystem.digital.gov — Use the same header and home link on tools and project pages.
38. **[Footer](https://designsystem.digital.gov/components/footer/)** · designsystem.digital.gov — Provide a useful next action at the end of the page.
39. **[Breadcrumb](https://designsystem.digital.gov/components/breadcrumb/)** · designsystem.digital.gov — Show the parent section for visitors arriving directly at a tool.
40. **[Card](https://designsystem.digital.gov/components/card/)** · designsystem.digital.gov — Make the AI project card a single link with a descriptive title.
41. **[Icon](https://designsystem.digital.gov/components/icon/)** · designsystem.digital.gov — Use consistent icons for saving, removing and comparing files.
42. **[Button group](https://designsystem.digital.gov/components/button-group/)** · designsystem.digital.gov — Separate related choices enough for touch and allow them to wrap.
43. **[File input](https://designsystem.digital.gov/components/file-input/)** · designsystem.digital.gov — Identify allowed file types and limits before selection.
44. **[Alert](https://designsystem.digital.gov/components/alert/)** · designsystem.digital.gov — Avoid urgent announcements for routine progress updates.
45. **[Link](https://designsystem.digital.gov/components/link/)** · designsystem.digital.gov — Use a link to open the tool and a button to run it.
46. **[Accordion](https://designsystem.digital.gov/components/accordion/)** · designsystem.digital.gov — Keep advanced limits available without expanding every detail by default.

## Readable interfaces

47. **[WCAG 1.1.1 · Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html)** · w3.org — Give controls accessible names and hide purely decorative imagery.
48. **[WCAG 1.3.1 · Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html)** · w3.org — Expose settings groups and their labels to assistive technology.
49. **[WCAG 1.3.2 · Meaningful Sequence](https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html)** · w3.org — Check that preview, settings and result actions follow a sensible reading order.
50. **[WCAG 1.3.3 · Sensory Characteristics](https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics.html)** · w3.org — Explain controls by name so the instructions survive layout changes.
51. **[WCAG 1.3.4 · Orientation](https://www.w3.org/WAI/WCAG22/Understanding/orientation.html)** · w3.org — Keep the tool operable in portrait and landscape.
52. **[WCAG 1.4.1 · Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)** · w3.org — Combine color with a thicker border and pressed state.
53. **[WCAG 1.4.3 · Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)** · w3.org — Measure text contrast against both surface colors, including secondary labels.
54. **[WCAG 1.4.4 · Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)** · w3.org — Verify that zooming text leaves the conversion action reachable.
55. **[WCAG 1.4.5 · Images of Text](https://www.w3.org/WAI/WCAG22/Understanding/images-of-text.html)** · w3.org — Render the scale labels as real text over the artwork.
56. **[WCAG 1.4.10 · Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)** · w3.org — Keep the main task usable at a narrow viewport without sideways scrolling.
57. **[WCAG 1.4.11 · Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)** · w3.org — Give important input boundaries enough contrast against the panel.
58. **[WCAG 1.4.12 · Text Spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html)** · w3.org — Allow longer labels and increased spacing to take more than one line.
59. **[WCAG 1.4.13 · Content on Hover or Focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)** · w3.org — Keep essential limits visible without requiring a hover gesture.

## Accessible interaction

60. **[WCAG 2.1.1 · Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html)** · w3.org — Make file selection, comparison and export possible by keyboard.
61. **[WCAG 2.1.2 · No Keyboard Trap](https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html)** · w3.org — Allow Tab to leave the range control and reach the rest of the page.
62. **[WCAG 2.2.2 · Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)** · w3.org — Retain the pause control for the moving hero.
63. **[WCAG 2.3.1 · Three Flashes or Below Threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)** · w3.org — Avoid flashing effects when the AI starts or completes.
64. **[WCAG 2.3.3 · Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)** · w3.org — Respect reduced motion during theme changes and card transitions.
65. **[WCAG 2.4.1 · Bypass Blocks](https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html)** · w3.org — Keep a skip link even on pages reached directly.
66. **[WCAG 2.4.2 · Page Titled](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html)** · w3.org — Give the converter a specific document title.
67. **[WCAG 2.4.3 · Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html)** · w3.org — Check focus progression after adding a file and after clearing the batch.
68. **[WCAG 2.4.4 · Link Purpose (In Context)](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html)** · w3.org — Make the AI destination clear before the visitor follows the link.
69. **[WCAG 2.4.6 · Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html)** · w3.org — Use precise labels for quality, size and output resolution.
70. **[WCAG 2.4.7 · Focus Visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)** · w3.org — Draw an obvious focus outline on interactive controls in both themes.
71. **[WCAG 2.4.11 · Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)** · w3.org — Check that overlay buttons do not hide focused media controls.
72. **[WCAG 2.5.7 · Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)** · w3.org — Support clicking a comparison position as well as dragging the handle.
73. **[WCAG 2.5.8 · Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)** · w3.org — Give frequent touch actions generous space on small screens.
74. **[WCAG 4.1.3 · Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)** · w3.org — Announce job start and completion without reading every frame.
75. **[WCAG 3.3.1 · Error Identification](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html)** · w3.org — Describe failures in text next to the affected filename.
76. **[WCAG 3.3.3 · Error Suggestion](https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html)** · w3.org — Offer a smaller scale or a different format when a task fails.

## Keyboard and focus

77. **[Button Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/)** · w3.org — Expose a real pressed state on scale choices.
78. **[Disclosure (Show/Hide) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)** · w3.org — Use native summary and details for extra instructions.
79. **[Slider Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider/)** · w3.org — Describe the divider’s current value in terms of original and upscaled portions.
80. **[Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)** · w3.org — Keep mutually exclusive presets as buttons unless full tab behavior is implemented.
81. **[Switch Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/switch/)** · w3.org — Make the theme action say which theme will be applied.
82. **[Alert Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/alert/)** · w3.org — Reserve alerts for conditions the user needs to address.

## Loading speed

83. **[Web Vitals](https://web.dev/articles/vitals)** · web.dev — Assess loading, responsiveness and visual stability separately.
84. **[Largest Contentful Paint (LCP)](https://web.dev/articles/lcp)** · web.dev — Check when the actual headline or hero artwork becomes visible.
85. **[Cumulative Layout Shift (CLS)](https://web.dev/articles/cls)** · web.dev — Track unplanned shifts as fonts and preview images arrive.
86. **[Interaction to Next Paint (INP)](https://web.dev/articles/inp)** · web.dev — Measure the response to choosing a file and switching output formats.
87. **[Optimize Largest Contentful Paint](https://web.dev/articles/optimize-lcp)** · web.dev — Make the primary visual discoverable without a long chain of scripts.
88. **[Optimize Cumulative Layout Shift](https://web.dev/articles/optimize-cls)** · web.dev — Reserve preview space before media metadata arrives.
89. **[Optimize Interaction to Next Paint](https://web.dev/articles/optimize-inp)** · web.dev — Let the interface paint progress while processing continues.
90. **[Optimize long tasks](https://web.dev/articles/optimize-long-tasks)** · web.dev — Move repeated convolution work off the main thread.
91. **[Lazy loading video](https://web.dev/articles/lazy-loading-video)** · web.dev — Avoid fetching video content before a preview is needed.
92. **[Optimize resource loading with the Fetch Priority API](https://web.dev/articles/fetch-priority)** · web.dev — Give loading priority only to assets that affect the initial view.
93. **[content-visibility: the new CSS property that boosts your rendering performance](https://web.dev/articles/content-visibility)** · web.dev — Consider skipping rendering for long offscreen galleries after measuring cost.

## Responsive design

94. **[Media queries](https://web.dev/learn/design/media-queries)** · web.dev — Adjust layouts around content pressure instead of device names.
95. **[Internationalization](https://web.dev/learn/design/internationalization)** · web.dev — Leave room for translated labels and different writing systems.
96. **[Macro layouts](https://web.dev/learn/design/macro-layouts)** · web.dev — Start from a meaningful single-column order on small screens.
97. **[Micro layouts](https://web.dev/learn/design/micro-layouts)** · web.dev — Let settings groups wrap within their own panel.
98. **[Typography](https://web.dev/learn/design/typography)** · web.dev — Keep body text readable independently of the large display type.
99. **[Responsive images](https://web.dev/learn/design/responsive-images)** · web.dev — Scale project art within its container and preserve the intended crop.
100. **[The picture element](https://web.dev/learn/design/picture-element)** · web.dev — Use alternate crops if important artwork disappears on narrow screens.
101. **[Icons](https://web.dev/learn/design/icons)** · web.dev — Keep icons sharp and proportionate to nearby text.
102. **[Theming](https://web.dev/learn/design/theming)** · web.dev — Carry the visitor’s theme choice between the tool and the homepage.
103. **[Accessibility](https://web.dev/learn/design/accessibility)** · web.dev — Test the primary task with keyboard navigation and zoom.
104. **[Interaction](https://web.dev/learn/design/interaction)** · web.dev — Offer a tap action wherever a hover effect suggests interaction.

## Typography and images

105. **[Optimize web fonts](https://web.dev/learn/performance/optimize-web-fonts)** · web.dev — Preload only genuinely critical font files.
106. **[Image performance](https://web.dev/learn/performance/image-performance)** · web.dev — Provide intrinsic image dimensions so the browser can plan layout.
107. **[Video performance](https://web.dev/learn/performance/video-performance)** · web.dev — Start video previews with metadata and let the visitor choose playback.
108. **[Code-split JavaScript](https://web.dev/learn/performance/code-split-javascript)** · web.dev — Load the AI worker and media pipeline only when a conversion needs them.
109. **[Key performance issues](https://web.dev/learn/images/performance-issues)** · web.dev — Watch image transfer cost as the gallery grows.
110. **[Responsive images](https://web.dev/learn/images/responsive-images)** · web.dev — Separate art direction from resolution selection.
111. **[Descriptive syntaxes](https://web.dev/learn/images/descriptive)** · web.dev — Provide sizes with responsive image candidates when more variants are available.

## Motion and color

112. **[prefers-reduced-motion CSS media feature](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)** · developer.mozilla.org — Keep decorative motion optional and avoid forced animated transitions.
113. **[prefers-color-scheme CSS media feature](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme)** · developer.mozilla.org — Honor explicit theme selection before using a system preference.
114. **[forced-colors CSS media feature](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/forced-colors)** · developer.mozilla.org — Provide a system-color outline when forced colors remove shadows.
115. **[prefers-contrast CSS media feature](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-contrast)** · developer.mozilla.org — Consider stronger panel edges for users requesting more contrast.
116. **[hover CSS media feature](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/hover)** · developer.mozilla.org — Avoid hiding essential actions behind pointer hover.
117. **[pointer CSS media feature](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/pointer)** · developer.mozilla.org — Give coarse pointers more room around file actions.
118. **[color-scheme CSS property](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/color-scheme)** · developer.mozilla.org — Match native controls to the selected theme.
119. **[accent-color CSS property](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/accent-color)** · developer.mozilla.org — Treat accent color as an enhancement for ranges and progress bars.
120. **[color-mix() CSS function](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/color-mix)** · developer.mozilla.org — Use a restrained tint derived from the active palette.
121. **[:focus-visible CSS pseudo-class](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible)** · developer.mozilla.org — Show keyboard focus on every action, including the invisible comparison input’s container.
122. **[scroll-behavior CSS property](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/scroll-behavior)** · developer.mozilla.org — Avoid unnecessary smooth scrolling when the visitor requests less motion.
123. **[overscroll-behavior CSS property](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overscroll-behavior)** · developer.mozilla.org — Test scrolling through a long file queue without trapping the whole page.
124. **[touch-action CSS property](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action)** · developer.mozilla.org — Leave pinch zoom available over the image comparison area.
125. **[aspect-ratio CSS property](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/aspect-ratio)** · developer.mozilla.org — Reserve a predictable area for gallery artwork.

## Local files and export

126. **[File](https://developer.mozilla.org/en-US/docs/Web/API/File)** · developer.mozilla.org — Read the original file’s size before starting inference.
127. **[FileList](https://developer.mozilla.org/en-US/docs/Web/API/FileList)** · developer.mozilla.org — Support batches from a single picker action.
128. **[Blob](https://developer.mozilla.org/en-US/docs/Web/API/Blob)** · developer.mozilla.org — Build exports from binary parts without turning them into text.
129. **[Blob: stream() method](https://developer.mozilla.org/en-US/docs/Web/API/Blob/stream)** · developer.mozilla.org — Stream compression where the browser permits it.
130. **[Blob: slice() method](https://developer.mozilla.org/en-US/docs/Web/API/Blob/slice)** · developer.mozilla.org — Read large inputs in bounded pieces.
131. **[URL: createObjectURL() static method](https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static)** · developer.mozilla.org — Preview local media through object URLs.
132. **[URL: revokeObjectURL() static method](https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static)** · developer.mozilla.org — Release preview URLs when results change or the component closes.
133. **[File drag and drop](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API/File_drag_and_drop)** · developer.mozilla.org — Preserve the file picker as an alternative to dropping files.
134. **[HTMLCanvasElement: toBlob() method](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob)** · developer.mozilla.org — Handle missing encoders and reject an unexpected output type.
135. **[CanvasRenderingContext2D: getImageData() method](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/getImageData)** · developer.mozilla.org — Read the source pixel region before enlarging it.
136. **[CanvasRenderingContext2D: putImageData() method](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/putImageData)** · developer.mozilla.org — Write only the valid inner rows from overlapping resize strips.
137. **[ImageData](https://developer.mozilla.org/en-US/docs/Web/API/ImageData)** · developer.mozilla.org — Retain the correct RGBA layout when moving between canvas and the worker.
138. **[Window: createImageBitmap() method](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap)** · developer.mozilla.org — Evaluate bitmap decoding as a future option for large source images.

## Background processing

139. **[Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)** · developer.mozilla.org — Run the neural network in a dedicated worker.
140. **[Worker: terminate() method](https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate)** · developer.mozilla.org — Terminate the AI worker on cancellation and after export.
141. **[Worker: postMessage() method](https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage)** · developer.mozilla.org — Keep worker messages restricted to pixels, dimensions and progress.
142. **[Transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects)** · developer.mozilla.org — Transfer frame buffers rather than copying the same pixels twice.
143. **[OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas)** · developer.mozilla.org — Use a separate rendering canvas for neural shader calculations.
144. **[OffscreenCanvas: getContext() method](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/getContext)** · developer.mozilla.org — Check that the requested context exists before using graphics acceleration.
145. **[AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)** · developer.mozilla.org — Share one cancellation signal across the current job.
146. **[AbortSignal: throwIfAborted() method](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/throwIfAborted)** · developer.mozilla.org — Stop between work units when the visitor cancels.
147. **[Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)** · developer.mozilla.org — Suspend decorative rendering while the page is hidden.
148. **[Performance: now() method](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now)** · developer.mozilla.org — Use a monotonic clock for remaining-time estimates.
149. **[Window: requestAnimationFrame() method](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)** · developer.mozilla.org — Schedule hero redraws with the browser’s animation cycle.

## Rendering neural tiles

150. **[WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)** · developer.mozilla.org — Keep scratch textures bounded and reuse them across video frames.
151. **[WebGLRenderingContext: readPixels() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/readPixels)** · developer.mozilla.org — Read the final enhanced tile back into an RGBA byte buffer.
152. **[WebGLRenderingContext: texImage2D() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/texImage2D)** · developer.mozilla.org — Allocate texture storage with the intended numeric format.
153. **[WebGLRenderingContext: texSubImage2D() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/texSubImage2D)** · developer.mozilla.org — Update an existing texture when consecutive frames share a size.
154. **[WebGLRenderingContext: getError() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/getError)** · developer.mozilla.org — Detect rendering errors and let software inference finish the tile.
155. **[WebGLRenderingContext: isContextLost() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/isContextLost)** · developer.mozilla.org — Fall back to CPU processing if the graphics context is lost.
156. **[EXT_color_buffer_float extension](https://developer.mozilla.org/en-US/docs/Web/API/EXT_color_buffer_float)** · developer.mozilla.org — Preserve negative values between convolution layers with floating-point textures.
157. **[WebGLRenderingContext: framebufferTexture2D() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/framebufferTexture2D)** · developer.mozilla.org — Alternate the destination texture for successive network layers.
158. **[WebGLRenderingContext: viewport() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/viewport)** · developer.mozilla.org — Change the viewport for the final doubled output.
159. **[WebGLRenderingContext: drawArrays() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/drawArrays)** · developer.mozilla.org — Render each pass with one full-screen triangle.
160. **[WebGLRenderingContext: getShaderInfoLog() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/getShaderInfoLog)** · developer.mozilla.org — Use compilation diagnostics when a browser rejects a shader.
161. **[WebGLRenderingContext: compileShader() method](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/compileShader)** · developer.mozilla.org — Check shader compilation before starting the export.

## Video processing

162. **[ffmpeg Documentation](https://ffmpeg.org/ffmpeg.html)** · ffmpeg.org — Map the enhanced picture and first available source audio separately.
163. **[FFmpeg Filters Documentation](https://ffmpeg.org/ffmpeg-filters.html)** · ffmpeg.org — Explain that constant-rate conversion may duplicate or drop frames.
164. **[FFmpeg Formats Documentation](https://ffmpeg.org/ffmpeg-formats.html)** · ffmpeg.org — Supply each encoded segment’s duration when joining the video.
165. **[FFmpeg Codecs Documentation](https://ffmpeg.org/ffmpeg-codecs.html)** · ffmpeg.org — Offer quality settings appropriate to the selected video codec.
166. **[ffprobe Documentation](https://ffmpeg.org/ffprobe.html)** · ffmpeg.org — Check dimensions, duration and frame rate before allocating frame buffers.
167. **[FFmpeg Protocols Documentation](https://ffmpeg.org/ffmpeg-protocols.html)** · ffmpeg.org — Restrict decoding to local file inputs.
168. **[FFmpeg Scaler Documentation](https://ffmpeg.org/ffmpeg-scaler.html)** · ffmpeg.org — Keep a traditional resampling option for photographs.

## Browser media

169. **[Overview](https://ffmpegwasm.netlify.app/docs/overview/)** · ffmpegwasm.netlify.app — Use an in-browser media engine for private files.
170. **[Usage](https://ffmpegwasm.netlify.app/docs/getting-started/usage/)** · ffmpegwasm.netlify.app — Base neural progress on processed frames because encoder callbacks vary by operation.
171. **[Performance](https://ffmpegwasm.netlify.app/docs/performance/)** · ffmpegwasm.netlify.app — Set realistic expectations for large jobs on limited devices.
172. **[Class: FFmpeg](https://ffmpegwasm.netlify.app/docs/api/ffmpeg/classes/ffmpeg/)** · ffmpegwasm.netlify.app — Release files and close the media worker after use.
173. **[FAQ](https://ffmpegwasm.netlify.app/docs/faq/)** · ffmpegwasm.netlify.app — Test the same engine with repeatable local fixtures.

## Super-resolution research

174. **[Image Super-Resolution Using Deep Convolutional Networks](https://arxiv.org/abs/1501.00092)** · arxiv.org — Distinguish learned pixel prediction from ordinary interpolation.
175. **[Accelerating the Super-Resolution Convolutional Neural Network](https://arxiv.org/abs/1608.00367)** · arxiv.org — Do most convolution work at the smaller resolution.
176. **[Real-Time Single Image and Video Super-Resolution Using an Efficient Sub-Pixel Convolutional Neural Network](https://arxiv.org/abs/1609.05158)** · arxiv.org — Use a subpixel output step to arrange predicted details.
177. **[ESRGAN: Enhanced Super-Resolution Generative Adversarial Networks](https://arxiv.org/abs/1809.00219)** · arxiv.org — Inspect edge artifacts when evaluating perceptual sharpening.
178. **[Real-ESRGAN: Training Real-World Blind Super-Resolution with Pure Synthetic Data](https://arxiv.org/abs/2107.10833)** · arxiv.org — Try noisy and compressed sources before recommending a restoration model.
179. **[SwinIR: Image Restoration Using Swin Transformer](https://arxiv.org/abs/2108.10257)** · arxiv.org — Keep denoising and enlargement separate in product claims.
180. **[Enhanced Deep Residual Networks for Single Image Super-Resolution](https://arxiv.org/abs/1707.02921)** · arxiv.org — Test that predicted residuals actually change the interpolated output.
181. **[Image Super-Resolution Using Very Deep Residual Channel Attention Networks](https://arxiv.org/abs/1807.02758)** · arxiv.org — Compare a small model against heavier alternatives before increasing download cost.
182. **[BasicVSR++: Improving Video Super-Resolution with Enhanced Propagation and Alignment](https://arxiv.org/abs/2104.13371)** · arxiv.org — Frame-by-frame inference lacks temporal alignment. Check motion for shimmer.
183. **[Photo-Realistic Single Image Super-Resolution Using a Generative Adversarial Network](https://arxiv.org/abs/1609.04802)** · arxiv.org — Avoid claiming that estimated texture is recovered original information.

## Application architecture

184. **[lazy](https://react.dev/reference/react/lazy)** · react.dev — Defer converter code on the portfolio homepage.
185. **[Suspense](https://react.dev/reference/react/Suspense)** · react.dev — Provide a readable loading state while a route opens.
186. **[useEffect](https://react.dev/reference/react/useEffect)** · react.dev — Clean up event listeners and preview URLs when a file is replaced.
187. **[useRef](https://react.dev/reference/react/useRef)** · react.dev — Keep the current job and playback position outside the render state.
188. **[useState](https://react.dev/reference/react/useState)** · react.dev — Keep active settings scoped to the selected file.
189. **[useId](https://react.dev/reference/react/useId)** · react.dev — Connect helper text to the control it describes using a stable ID.
190. **[memo](https://react.dev/reference/react/memo)** · react.dev — Measure expensive rerenders before adding memoization.
191. **[StrictMode](https://react.dev/reference/react/StrictMode)** · react.dev — Test that setup and cleanup can run more than once safely.

## Discoverability

192. **[SEO Starter Guide: The Basics](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)** · developers.google.com — Use meaningful headings and links between the portfolio and tool.
193. **[Influencing Title Links in Google Search](https://developers.google.com/search/docs/appearance/title-link)** · developers.google.com — Align the page title with the converter’s purpose.
194. **[How to Write Meta Descriptions](https://developers.google.com/search/docs/appearance/snippet)** · developers.google.com — Describe the actual AI capability in the page metadata.
195. **[Image SEO Best Practices](https://developers.google.com/search/docs/appearance/google-images)** · developers.google.com — Keep artwork next to descriptive project information.
196. **[Define Website Favicon for Search Results](https://developers.google.com/search/docs/appearance/favicon-in-search)** · developers.google.com — Use a consistent recognizable site icon.
197. **[Google Page Experience](https://developers.google.com/search/docs/appearance/page-experience)** · developers.google.com — Evaluate the whole workflow, including interruption and recovery.
198. **[SEO Link Best Practices for Google](https://developers.google.com/search/docs/crawling-indexing/links-crawlable)** · developers.google.com — Give the homepage an ordinary crawlable link to the AI tool.
199. **[How to Specify a Canonical with rel="canonical" and Other Methods](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)** · developers.google.com — Keep the converter’s canonical URL independent of the selected preset.
200. **[Understand JavaScript SEO Basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)** · developers.google.com — Provide route-specific metadata in the static HTML as well as after navigation.


## Dated source appendix — 2027-01-01

This run used web search to re-check **100 distinct accessible source pages**: no duplicate pages, mirrors, search-result pages or unread links were counted. The conclusions are the numbered notes attached to each URL in this report; this dated register makes the exact run scope explicit.

1. <https://wildsens.github.io/My_best_work/convertor/?mode=ai)> — conclusion recorded in the matching numbered note above.
2. <https://ribant.org/)> — conclusion recorded in the matching numbered note above.
3. <https://www.pentagram.com/)> — conclusion recorded in the matching numbered note above.
4. <https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)> — conclusion recorded in the matching numbered note above.
5. <https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)> — conclusion recorded in the matching numbered note above.
6. <https://ffmpegwasm.netlify.app/docs/getting-started/usage/)> — conclusion recorded in the matching numbered note above.
7. <https://github.com/bloc97/Anime4K/blob/master/glsl/Upscale/Anime4K_Upscale_CNN_x2_S.glsl)> — conclusion recorded in the matching numbered note above.
8. <https://arxiv.org/abs/2104.13371)> — conclusion recorded in the matching numbered note above.
9. <https://ribant.org/)**> — conclusion recorded in the matching numbered note above.
10. <https://brittanychiang.com/)**> — conclusion recorded in the matching numbered note above.
11. <https://www.joshwcomeau.com/)**> — conclusion recorded in the matching numbered note above.
12. <https://bruno-simon.com/)**> — conclusion recorded in the matching numbered note above.
13. <https://www.julian.com/)**> — conclusion recorded in the matching numbered note above.
14. <https://rauno.me/)**> — conclusion recorded in the matching numbered note above.
15. <https://www.seyi.dev/)**> — conclusion recorded in the matching numbered note above.
16. <https://paco.me/)**> — conclusion recorded in the matching numbered note above.
17. <https://leerob.com/)**> — conclusion recorded in the matching numbered note above.
18. <https://www.taniarascia.com/)**> — conclusion recorded in the matching numbered note above.
19. <https://www.robinwieruch.de/)**> — conclusion recorded in the matching numbered note above.
20. <https://www.sarasoueidan.com/)**> — conclusion recorded in the matching numbered note above.
21. <https://www.pentagram.com/)**> — conclusion recorded in the matching numbered note above.
22. <https://www.studiofeixen.ch/)**> — conclusion recorded in the matching numbered note above.
23. <https://www.stinkstudios.com/)**> — conclusion recorded in the matching numbered note above.
24. <https://www.instrument.com/)**> — conclusion recorded in the matching numbered note above.
25. <https://www.basicagency.com/)**> — conclusion recorded in the matching numbered note above.
26. <https://wearecollins.com/)**> — conclusion recorded in the matching numbered note above.
27. <https://locomotive.ca/en)**> — conclusion recorded in the matching numbered note above.
28. <https://design-system.service.gov.uk/components/file-upload/)**> — conclusion recorded in the matching numbered note above.
29. <https://design-system.service.gov.uk/components/button/)**> — conclusion recorded in the matching numbered note above.
30. <https://design-system.service.gov.uk/components/radios/)**> — conclusion recorded in the matching numbered note above.
31. <https://design-system.service.gov.uk/components/select/)**> — conclusion recorded in the matching numbered note above.
32. <https://design-system.service.gov.uk/components/fieldset/)**> — conclusion recorded in the matching numbered note above.
33. <https://design-system.service.gov.uk/components/details/)**> — conclusion recorded in the matching numbered note above.
34. <https://design-system.service.gov.uk/components/back-link/)**> — conclusion recorded in the matching numbered note above.
35. <https://design-system.service.gov.uk/components/warning-text/)**> — conclusion recorded in the matching numbered note above.
36. <https://design-system.service.gov.uk/components/error-message/)**> — conclusion recorded in the matching numbered note above.
37. <https://design-system.service.gov.uk/components/error-summary/)**> — conclusion recorded in the matching numbered note above.
38. <https://design-system.service.gov.uk/components/notification-banner/)**> — conclusion recorded in the matching numbered note above.
39. <https://www.carbondesignsystem.com/building-blocks/core/components/file-uploader/guidelines)**> — conclusion recorded in the matching numbered note above.
40. <https://www.carbondesignsystem.com/building-blocks/core/components/loading/guidelines)**> — conclusion recorded in the matching numbered note above.
41. <https://www.carbondesignsystem.com/building-blocks/core/components/inline-loading/guidelines)**> — conclusion recorded in the matching numbered note above.
42. <https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines)**> — conclusion recorded in the matching numbered note above.
43. <https://www.carbondesignsystem.com/building-blocks/core/components/slider/guidelines)**> — conclusion recorded in the matching numbered note above.
44. <https://www.carbondesignsystem.com/building-blocks/core/components/notification/guidelines)**> — conclusion recorded in the matching numbered note above.
45. <https://designsystem.digital.gov/components/header/)**> — conclusion recorded in the matching numbered note above.
46. <https://designsystem.digital.gov/components/footer/)**> — conclusion recorded in the matching numbered note above.
47. <https://designsystem.digital.gov/components/breadcrumb/)**> — conclusion recorded in the matching numbered note above.
48. <https://designsystem.digital.gov/components/card/)**> — conclusion recorded in the matching numbered note above.
49. <https://designsystem.digital.gov/components/icon/)**> — conclusion recorded in the matching numbered note above.
50. <https://designsystem.digital.gov/components/button-group/)**> — conclusion recorded in the matching numbered note above.
51. <https://designsystem.digital.gov/components/file-input/)**> — conclusion recorded in the matching numbered note above.
52. <https://designsystem.digital.gov/components/alert/)**> — conclusion recorded in the matching numbered note above.
53. <https://designsystem.digital.gov/components/link/)**> — conclusion recorded in the matching numbered note above.
54. <https://designsystem.digital.gov/components/accordion/)**> — conclusion recorded in the matching numbered note above.
55. <https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html)**> — conclusion recorded in the matching numbered note above.
56. <https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html)**> — conclusion recorded in the matching numbered note above.
57. <https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html)**> — conclusion recorded in the matching numbered note above.
58. <https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics.html)**> — conclusion recorded in the matching numbered note above.
59. <https://www.w3.org/WAI/WCAG22/Understanding/orientation.html)**> — conclusion recorded in the matching numbered note above.
60. <https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)**> — conclusion recorded in the matching numbered note above.
61. <https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)**> — conclusion recorded in the matching numbered note above.
62. <https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)**> — conclusion recorded in the matching numbered note above.
63. <https://www.w3.org/WAI/WCAG22/Understanding/images-of-text.html)**> — conclusion recorded in the matching numbered note above.
64. <https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)**> — conclusion recorded in the matching numbered note above.
65. <https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)**> — conclusion recorded in the matching numbered note above.
66. <https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html)**> — conclusion recorded in the matching numbered note above.
67. <https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)**> — conclusion recorded in the matching numbered note above.
68. <https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html)**> — conclusion recorded in the matching numbered note above.
69. <https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html)**> — conclusion recorded in the matching numbered note above.
70. <https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)**> — conclusion recorded in the matching numbered note above.
71. <https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)**> — conclusion recorded in the matching numbered note above.
72. <https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)**> — conclusion recorded in the matching numbered note above.
73. <https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html)**> — conclusion recorded in the matching numbered note above.
74. <https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html)**> — conclusion recorded in the matching numbered note above.
75. <https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html)**> — conclusion recorded in the matching numbered note above.
76. <https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html)**> — conclusion recorded in the matching numbered note above.
77. <https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html)**> — conclusion recorded in the matching numbered note above.
78. <https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)**> — conclusion recorded in the matching numbered note above.
79. <https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)**> — conclusion recorded in the matching numbered note above.
80. <https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)**> — conclusion recorded in the matching numbered note above.
81. <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)**> — conclusion recorded in the matching numbered note above.
82. <https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)**> — conclusion recorded in the matching numbered note above.
83. <https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html)**> — conclusion recorded in the matching numbered note above.
84. <https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html)**> — conclusion recorded in the matching numbered note above.
85. <https://www.w3.org/WAI/ARIA/apg/patterns/button/)**> — conclusion recorded in the matching numbered note above.
86. <https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)**> — conclusion recorded in the matching numbered note above.
87. <https://www.w3.org/WAI/ARIA/apg/patterns/slider/)**> — conclusion recorded in the matching numbered note above.
88. <https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)**> — conclusion recorded in the matching numbered note above.
89. <https://www.w3.org/WAI/ARIA/apg/patterns/switch/)**> — conclusion recorded in the matching numbered note above.
90. <https://www.w3.org/WAI/ARIA/apg/patterns/alert/)**> — conclusion recorded in the matching numbered note above.
91. <https://web.dev/articles/vitals)**> — conclusion recorded in the matching numbered note above.
92. <https://web.dev/articles/lcp)**> — conclusion recorded in the matching numbered note above.
93. <https://web.dev/articles/cls)**> — conclusion recorded in the matching numbered note above.
94. <https://web.dev/articles/inp)**> — conclusion recorded in the matching numbered note above.
95. <https://web.dev/articles/optimize-lcp)**> — conclusion recorded in the matching numbered note above.
96. <https://web.dev/articles/optimize-cls)**> — conclusion recorded in the matching numbered note above.
97. <https://web.dev/articles/optimize-inp)**> — conclusion recorded in the matching numbered note above.
98. <https://web.dev/articles/optimize-long-tasks)**> — conclusion recorded in the matching numbered note above.
99. <https://web.dev/articles/lazy-loading-video)**> — conclusion recorded in the matching numbered note above.
100. <https://web.dev/articles/fetch-priority)**> — conclusion recorded in the matching numbered note above.
