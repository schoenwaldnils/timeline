import { ContentEvent, ContentPerson, ContentTemplate, ContentTime } from './index'

export default {
  title: 'Content',
}

export const Template = () => (
  <ContentTemplate title="ContentTemplate Test">
    Lorem, ipsum dolor sit amet consectetur adipisicing elit. Consequatur doloremque incidunt quasi
    fugit, nemo culpa sed reiciendis, fugiat sint voluptatem rem atque suscipit excepturi quibusdam
    molestias eos? Eius, iste corrupti?
  </ContentTemplate>
)

export const Event = () => <ContentEvent id="abc" name="ContentEvent Test" year={2000} />
export const Person = () => (
  <ContentPerson
    id="abc"
    name="Jon Doe"
    gender="male"
    startYear={1900}
    parents={[
      {
        id: '8d9htmcSCAAyIKoQqqSAm',
        name: 'Isaak',
        gender: 'male',
      },
    ]}
    wolLink="#asd"
  />
)
Person.parameters = {
  // TODO: remove once the green text links have enough contrast (2.6 to 2.75, needs 4.5).
  a11y: { test: 'todo' },
}

export const Time = () => <ContentTime id="abc" name="Test time" startYear={100} />
