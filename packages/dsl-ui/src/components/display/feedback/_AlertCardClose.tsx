import { X } from 'lucide-react';

import { IconButton } from '@dsl-ui/components/controls/buttons/IconButton.js';

/** The close button of an AlertCard: named "<closeLabel> <title>" so several cards give distinct buttons. */
export function AlertCardClose({ closeLabel, title, onClose }: { closeLabel: string; title: string; onClose: () => void }) {
	return (
		<IconButton
			icon={<X aria-hidden="true" className="h-4 w-4" />}
			aria-label={`${closeLabel} ${title}`}
			size="icon-sm"
			onClick={() => onClose()}
		/>
	);
}
