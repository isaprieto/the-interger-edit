# The Integer Edit

An interactive branch-and-bound walkthrough for a two-variable integer program. Open `index.html` in a browser to use it locally. Keep the HTML, stylesheet, and both JavaScript files in the same folder.

- **Step** solves one node's LP and shows its decision.
- **Run to end** resolves all pending nodes and reports the certified optimum.
- **Reset** restores the search to its pending root node. The graph returns to the root LP relaxation.
- Select any node in the branching diagram. Edge labels show the constraint added at each split.
- The graph sits beside the tree on wider screens and immediately below it on narrow screens. **View node graph** jumps directly to the plot. **Show root relaxation** lets you consult the original LP and return to the selected node. Pending nodes show a preview without advancing the search.
- The **Decision Log** lists explored nodes in processing order with their LP bounds and search decisions.

The LP solver evaluates feasible pairwise intersections of constraint boundaries. The search explores depth first, branches on the first fractional variable, and visits the floor branch before the ceiling branch. The explored count includes infeasible nodes and nodes pruned after their LP is solved.

## Expected results

| Check | Result |
| --- | --- |
| Root LP feasible vertices | (0, 0), (6, 0), (44/9, 20/9), (0, 40/7) |
| Root LP maximizer | (44/9, 20/9) |
| Root LP bound | 572/9 ≈ 63.5556 |
| Unique integer maximizer | (1, 5) |
| Integer objective | 63 |
| Nodes explored | 13 (6 branched, 4 integer, 2 infeasible, 1 pruned) |

## Publish on GitHub Pages

1. Create a GitHub repository named `the-integer-edit`.
2. Upload the four app files to the root of the `main` branch and commit them. You can also include this README.
3. In the repository, open **Settings → Pages**. Under **Source**, choose **Deploy from a branch**.
4. Select **main** and **/(root)**, then **Save**.
5. Once publishing finishes, open **Visit site** from the Pages settings.

[GitHub Pages publishing documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
