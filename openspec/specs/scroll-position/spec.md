# scroll-position Specification

## Purpose

Lets users continue where they left off in the Timeline and in the Sequence by remembering the scroll position of each view in their browser.

## Requirements

### Requirement: Scroll position survives a reload

The system SHALL restore the horizontal and the vertical scroll position of the Timeline and of the Sequence after the page is reloaded.

#### Scenario: Reload the Timeline

- **GIVEN** a user has scrolled the Timeline both sideways and down
- **WHEN** the user reloads the page
- **THEN** the Timeline shows the same horizontal and vertical scroll position

#### Scenario: Reload the Sequence

- **GIVEN** a user has scrolled the Sequence both sideways and down
- **WHEN** the user reloads the page
- **THEN** the Sequence shows the same horizontal and vertical scroll position

#### Scenario: Scrolled along one axis only

- **GIVEN** a user has scrolled a view sideways but not down
- **WHEN** the user reloads the page
- **THEN** the view shows the same horizontal position and stays at the top

#### Scenario: Scrolled back to the start

- **GIVEN** a user has scrolled a view away from the start and then back to it
- **WHEN** the user reloads the page
- **THEN** the view is at the start

### Requirement: Each view has its own position

The system SHALL remember the scroll positions of the Timeline and of the Sequence independently of each other.

#### Scenario: Scrolling one view leaves the other unchanged

- **GIVEN** a user has scrolled the Timeline and has never scrolled the Sequence
- **WHEN** the user opens the Sequence
- **THEN** the Sequence is at the start

#### Scenario: Return through the view switch

- **GIVEN** a user has scrolled the Timeline and then opened the Sequence
- **WHEN** the user switches back to the Timeline
- **THEN** the Timeline shows the scroll position the user left it at

### Requirement: Position is kept between visits

The system SHALL keep the saved scroll positions in the user's browser after the tab or the browser is closed.

#### Scenario: Later visit in the same browser

- **GIVEN** a user has scrolled a view and closed the tab
- **WHEN** the user opens the same view in a new tab
- **THEN** the view shows the saved scroll position

### Requirement: Missing or unusable positions are ignored

The system SHALL show a view at its start when no usable scroll position is saved for it.

#### Scenario: First visit

- **WHEN** a user opens a view for which no position is saved
- **THEN** the view is at the start

#### Scenario: Damaged saved value

- **GIVEN** the saved value for a view is not a valid scroll position
- **WHEN** the user opens that view
- **THEN** the view renders without an error and is at the start

### Requirement: Position beyond the content is limited

The system SHALL scroll as far as the content allows when the saved position lies beyond the current size of the view.

#### Scenario: View has become smaller

- **GIVEN** the saved position lies beyond the right or lower end of the view, for example because entries were removed
- **WHEN** the user opens the view
- **THEN** the view is scrolled to its end on that axis
